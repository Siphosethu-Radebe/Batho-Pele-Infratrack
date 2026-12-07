// National Treasury Central Supplier Database (CSD) & SARS Tax Pin Verification Adapter

const MOCK_TREASURY_CSD_REGISTRY = {
  MAAA0814209: {
    legalName: 'Vaal Tar & Road Surfacing (Pty) Ltd',
    taxComplianceStatus: 'COMPLIANT',
    taxPinExpiry: '2027-08-31',
    bbbeeLevel: 'Level 1 (135%)',
    cidbGrade: '4CE PE',
    bankVerified: true,
    restrictedSupplier: false,
    governmentEmployeeFlag: false,
  },
  MAAA0792114: {
    legalName: 'Umgeni Pipe & Civils CC',
    taxComplianceStatus: 'COMPLIANT',
    taxPinExpiry: '2027-05-15',
    bbbeeLevel: 'Level 1 (135%)',
    cidbGrade: '5CE',
    bankVerified: true,
    restrictedSupplier: false,
    governmentEmployeeFlag: false,
  },
  MAAA0921540: {
    legalName: 'Lekoa Grid & Lighting Solutions',
    taxComplianceStatus: 'COMPLIANT',
    taxPinExpiry: '2027-11-20',
    bbbeeLevel: 'Level 2 (125%)',
    cidbGrade: '3EP PE',
    bankVerified: true,
    restrictedSupplier: false,
    governmentEmployeeFlag: false,
  },
  MAAA0641290: {
    legalName: 'Mzanzi Civil & Tar (Pty) Ltd',
    taxComplianceStatus: 'NON_COMPLIANT',
    taxPinExpiry: '2025-10-01 (EXPIRED)',
    bbbeeLevel: 'Level 4 (100%)',
    cidbGrade: '2CE',
    bankVerified: true,
    restrictedSupplier: true,
    governmentEmployeeFlag: false,
  },
  MAAA0518832: {
    legalName: 'Highveld Luminaires CC',
    taxComplianceStatus: 'COMPLIANT',
    taxPinExpiry: '2027-02-28',
    bbbeeLevel: 'Level 2 (125%)',
    cidbGrade: '3EP',
    bankVerified: true,
    restrictedSupplier: false,
    governmentEmployeeFlag: false,
  },
};

export function getCsdIntegrationStatus() {
  const configured = Boolean(process.env.CSD_API_URL && process.env.CSD_API_KEY);
  return {
    provider: 'National Treasury CSD & SARS Tax Compliance Pin API',
    configured,
    mode: configured ? 'LIVE_TREASURY_API' : 'TREASURY_SANDBOX_REGISTRY',
    endpoint: process.env.CSD_API_URL || 'https://api.csd.gov.za/v2/Supplier/Verify (sandbox)',
  };
}

export async function verifyCsdSupplier(csdNumber) {
  const code = String(csdNumber || '').trim().toUpperCase();
  if (!code) {
    throw new Error('CSD Supplier Number (e.g. MAAA0814209) is required.');
  }

  // If live National Treasury CSD credentials are configured, query real endpoint
  if (process.env.CSD_API_URL && process.env.CSD_API_KEY) {
    const res = await fetch(`${process.env.CSD_API_URL}?supplierNumber=${encodeURIComponent(code)}`, {
      headers: {
        Authorization: `Bearer ${process.env.CSD_API_KEY}`,
        Accept: 'application/json',
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || `CSD API lookup failed (${res.status})`);
    return { source: 'LIVE_TREASURY_API', csdNumber: code, checkedAt: new Date().toISOString(), ...data };
  }

  // Realistic National Treasury CSD sandbox verification
  const record = MOCK_TREASURY_CSD_REGISTRY[code];
  if (!record) {
    return {
      source: 'TREASURY_SANDBOX_REGISTRY',
      csdNumber: code,
      found: false,
      taxComplianceStatus: code.startsWith('INTERNAL') ? 'COMPLIANT' : 'UNKNOWN',
      checkedAt: new Date().toISOString(),
    };
  }

  return {
    source: 'TREASURY_SANDBOX_REGISTRY',
    csdNumber: code,
    found: true,
    checkedAt: new Date().toISOString(),
    ...record,
  };
}
