import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { UPLOADS_DIR } from '../db.js';

/**
 * POPIA South African Cloud Object Storage Abstraction (AWS S3 af-south-1 / Cloudflare R2 / Local)
 * Zero external dependencies — implements AWS Signature Version 4 (SigV4) PUT when
 * S3_BUCKET + S3_ACCESS_KEY_ID + S3_SECRET_ACCESS_KEY are configured in .env.
 */

export function getObjectStorageStatus() {
  const configured = Boolean(
    process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY
  );
  return {
    provider: configured
      ? process.env.S3_ENDPOINT
        ? 'S3-Compatible Object Storage (R2 / MinIO / SITA)'
        : `AWS S3 (${process.env.S3_REGION || 'af-south-1'})`
      : 'Local SHA-256 Sealed Storage (S3/R2 SigV4 Driver Ready)',
    bucket: process.env.S3_BUCKET || 'local-uploads',
    region: process.env.S3_REGION || 'af-south-1',
    kms_encrypted: Boolean(process.env.S3_KMS_KEY_ID),
    configured,
    mode: configured ? 'LIVE_CLOUD_OBJECT_STORAGE' : 'LOCAL_FILESYSTEM_FALLBACK',
  };
}

function hmacSha256(key, data) {
  return crypto.createHmac('sha256', key).update(data).digest();
}

function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function uploadToS3SigV4({ key, buffer, contentType }) {
  const bucket = process.env.S3_BUCKET;
  const region = process.env.S3_REGION || 'af-south-1';
  const accessKey = process.env.S3_ACCESS_KEY_ID;
  const secretKey = process.env.S3_SECRET_ACCESS_KEY;
  const customEndpoint = (process.env.S3_ENDPOINT || '').replace(/\/$/, '');

  const host = customEndpoint
    ? new URL(customEndpoint).host
    : `${bucket}.s3.${region}.amazonaws.com`;
  const urlPath = customEndpoint ? `/${bucket}/${key}` : `/${key}`;
  const fullUrl = customEndpoint ? `${customEndpoint}/${bucket}/${key}` : `https://${host}/${key}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(buffer);

  const canonicalHeaders =
    `content-type:${contentType}\n` +
    `host:${host}\n` +
    `x-amz-content-sha256:${payloadHash}\n` +
    `x-amz-date:${amzDate}\n`;
  const signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';

  const canonicalRequest = ['PUT', urlPath, '', canonicalHeaders, signedHeaders, payloadHash].join('\n');
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, credentialScope, sha256Hex(canonicalRequest)].join('\n');

  const kDate = hmacSha256(`AWS4${secretKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, 's3');
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  const authHeader = `AWS4-HMAC-SHA256 Credential=${accessKey}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

  const resp = await fetch(fullUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': contentType,
      'x-amz-content-sha256': payloadHash,
      'x-amz-date': amzDate,
      Authorization: authHeader,
      ...(process.env.S3_KMS_KEY_ID
        ? { 'x-amz-server-side-encryption': 'aws:kms', 'x-amz-server-side-encryption-aws-kms-key-id': process.env.S3_KMS_KEY_ID }
        : {}),
    },
    body: buffer,
  });

  if (!resp.ok) {
    throw new Error(`Cloud object storage upload failed (${resp.status})`);
  }
  const publicBase = (process.env.S3_PUBLIC_BASE_URL || '').replace(/\/$/, '');
  return {
    url: publicBase ? `${publicBase}/${key}` : fullUrl,
    storage: 'S3_CLOUD',
  };
}

/**
 * Persists an evidence buffer to S3/R2 if configured, while keeping a local
 * verifiable copy for perceptual hashing and offline fallback.
 */
export async function persistEvidenceAsset({ filename, buffer, contentType = 'image/jpeg' }) {
  const safeName = path.basename(filename);
  const localPath = path.join(UPLOADS_DIR, safeName);
  fs.writeFileSync(localPath, buffer);
  const hash = sha256Hex(buffer);

  if (process.env.S3_BUCKET && process.env.S3_ACCESS_KEY_ID && process.env.S3_SECRET_ACCESS_KEY) {
    try {
      const cloud = await uploadToS3SigV4({ key: `evidence/${safeName}`, buffer, contentType });
      return { url: cloud.url, localUrl: `/uploads/${safeName}`, hash, storage: 'S3_CLOUD' };
    } catch {
      // Fallback to local sealed storage without dropping contractor evidence
    }
  }

  return { url: `/uploads/${safeName}`, localUrl: `/uploads/${safeName}`, hash, storage: 'LOCAL_SEALED' };
}
