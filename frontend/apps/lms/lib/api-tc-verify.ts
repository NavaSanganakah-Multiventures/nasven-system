/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Public Transfer Certificate (TC) Verification Client
 * Direct public verification against sovereign VPS gateway (No auth required)
 */

export interface VerifiedTcData {
  tc_number: string;
  issue_date: string;
  date_of_leaving: string | null;
  status: string;
  last_class_studied: string;
  verification_hash: string;
  first_name: string;
  last_name: string | null;
  father_name: string;
  date_of_birth: string;
  scholar_number: string;
  school_name: string;
  school_slug: string;
}

export async function verifyTransferCertificate(
  tcNumOrHash: string
): Promise<{ success: boolean; valid: boolean; data?: VerifiedTcData; message?: string }> {
  try {
    const query = encodeURIComponent(tcNumOrHash.trim());
    const res = await fetch(`/api/v1/lms/school/tc/verify/${query}`);
    const json = await res.json().catch(() => null);
    if (!res.ok || !json?.success) {
      return {
        success: false,
        valid: false,
        message: json?.message || 'प्रमाण-पत्र आधिकारिक पंजी में नहीं मिला या अमान्य है।',
      };
    }
    return { success: true, valid: true, data: json.data };
  } catch {
    return {
      success: false,
      valid: false,
      message: 'सर्वर से संपर्क नहीं हो सका। कृपया नेटवर्क कनेक्शन जांचें।',
    };
  }
}
