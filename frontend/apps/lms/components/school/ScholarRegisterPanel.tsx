'use client';

import React, { useState, useEffect } from 'react';
import {
  Users,
  Search,
  Plus,
  FileText,
  Printer,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  X,
  GraduationCap,
} from 'lucide-react';
import { schoolAPI } from '@/lib/api-school';

export function ScholarRegisterPanel({ isManager }: { isManager: boolean }) {
  const [scholars, setScholars] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('STUDYING');

  // Modals state
  const [showNewModal, setShowNewModal] = useState(false);
  const [showTcModal, setShowTcModal] = useState(false);
  const [selectedScholar, setSelectedScholar] = useState<any | null>(null);
  const [issuedTcData, setIssuedTcData] = useState<any | null>(null);
  const [showPrintModal, setShowPrintModal] = useState(false);

  // New scholar form
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    fatherName: '',
    motherName: '',
    dateOfBirth: '',
    admissionClass: 'कक्षा १ (Class 1)',
    contactPhone: '',
    samagraId: '',
    udisePenNumber: '',
  });

  // TC Form
  const [tcFormData, setTcFormData] = useState({
    reasonForLeaving: 'अभिभावक का स्थानांतरण (Parent Transfer)',
    conductAndCharacter: 'उत्कृष्ट (Exemplary)',
    isDuesCleared: true,
  });

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadScholars = async () => {
    setLoading(true);
    try {
      const res = await schoolAPI.getScholars({
        search: search || undefined,
        class: classFilter || undefined,
        status: statusFilter,
      });
      if (res.success && res.data) {
        setScholars(res.data);
      }
    } catch (e) {
      console.warn('Failed to load scholars:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadScholars();
  }, [search, classFilter, statusFilter]);

  const handleRegisterScholar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await schoolAPI.registerScholar(formData);
      if (res.success) {
        setShowNewModal(false);
        setFormData({
          firstName: '',
          lastName: '',
          fatherName: '',
          motherName: '',
          dateOfBirth: '',
          admissionClass: 'कक्षा १ (Class 1)',
          contactPhone: '',
          samagraId: '',
          udisePenNumber: '',
        });
        loadScholars();
      } else {
        setErrorMsg(res.error?.message || 'पंजीयन विफल रहा।');
      }
    } catch {
      setErrorMsg('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setSaving(false);
    }
  };

  const handleIssueTc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedScholar) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const res = await schoolAPI.issueTransferCertificate({
        scholarId: selectedScholar.scholar_id,
        reasonForLeaving: tcFormData.reasonForLeaving,
        conductAndCharacter: tcFormData.conductAndCharacter,
        isDuesCleared: tcFormData.isDuesCleared,
      });
      if (res.success && res.data) {
        setIssuedTcData({
          ...res.data,
          scholar: selectedScholar,
        });
        setShowTcModal(false);
        setShowPrintModal(true);
        loadScholars();
      } else {
        setErrorMsg(res.error?.message || 'TC जारी नहीं हो सका।');
      }
    } catch {
      setErrorMsg('सर्वर से संपर्क नहीं हो सका।');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Action and Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-xl bg-slate-900 border border-slate-800">
        <div className="flex flex-1 items-center space-x-2">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="नाम, छात्र पंजी क्रमांक या समग्र ID खोजें..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/50"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="py-1.5 px-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300 focus:outline-none"
          >
            <option value="STUDYING">अध्ययनरत (Studying)</option>
            <option value="TC_ISSUED">TC निर्गत (TC Issued)</option>
            <option value="ALL">समस्त (All Records)</option>
          </select>
        </div>

        {isManager && (
          <button
            onClick={() => setShowNewModal(true)}
            className="flex items-center justify-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>नवीन छात्र प्रवेश (New Scholar)</span>
          </button>
        )}
      </div>

      {/* Scholars Register Table */}
      <div className="rounded-xl bg-slate-900/60 border border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider text-[10px] border-b border-slate-800">
              <tr>
                <th className="px-4 py-3">पंजी क्रमांक (Scholar No.)</th>
                <th className="px-4 py-3">छात्र का नाम</th>
                <th className="px-4 py-3">माता / पिता का नाम</th>
                <th className="px-4 py-3">जन्म तिथि (DOB)</th>
                <th className="px-4 py-3">वर्तमान कक्षा</th>
                <th className="px-4 py-3">स्थिति</th>
                <th className="px-4 py-3 text-right">कार्य</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-slate-500">
                    दाखिल-खारिज पंजी लोड हो रही है...
                  </td>
                </tr>
              ) : scholars.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-8 text-slate-500">
                    कोई छात्र रिकॉर्ड नहीं मिला।
                  </td>
                </tr>
              ) : (
                scholars.map((s) => (
                  <tr key={s.scholar_id || s.id} className="hover:bg-slate-800/20 transition">
                    <td className="px-4 py-3 font-mono font-semibold text-amber-400">
                      {s.scholar_number}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-200">
                      {s.first_name} {s.last_name || ''}
                    </td>
                    <td className="px-4 py-3 text-slate-400">
                      <div>{s.father_name}</div>
                      <div className="text-[10px] text-slate-500">{s.mother_name}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-300 font-mono">
                      {s.date_of_birth?.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      {s.current_class}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${
                          s.status === 'STUDYING'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                        }`}
                      >
                        {s.status === 'STUDYING' ? 'अध्ययनरत' : 'TC निर्गत'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      {isManager && s.status === 'STUDYING' && (
                        <button
                          onClick={() => {
                            setSelectedScholar(s);
                            setShowTcModal(true);
                          }}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-rose-950/60 text-slate-300 hover:text-rose-300 text-[11px] border border-slate-700 transition cursor-pointer"
                        >
                          TC जारी करें
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Scholar Admission Modal */}
      {showNewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-base font-bold text-slate-100 flex items-center space-x-2">
                <GraduationCap className="w-5 h-5 text-emerald-400" />
                <span>नवीन छात्र प्रवेश (New Scholar Admission)</span>
              </h3>
              <button onClick={() => setShowNewModal(false)} className="text-slate-400 hover:text-slate-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            {errorMsg && (
              <div className="mt-3 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleRegisterScholar} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400">प्रथम नाम (First Name) *</label>
                  <input
                    type="text"
                    required
                    value={formData.firstName}
                    onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                    className="w-full mt-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-100"
                  />
                </div>
                <div>
                  <label className="text-slate-400">उपनाम (Last Name)</label>
                  <input
                    type="text"
                    value={formData.lastName}
                    onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                    className="w-full mt-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400">पिता का नाम *</label>
                  <input
                    type="text"
                    required
                    value={formData.fatherName}
                    onChange={(e) => setFormData({ ...formData, fatherName: e.target.value })}
                    className="w-full mt-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-100"
                  />
                </div>
                <div>
                  <label className="text-slate-400">माता का नाम *</label>
                  <input
                    type="text"
                    required
                    value={formData.motherName}
                    onChange={(e) => setFormData({ ...formData, motherName: e.target.value })}
                    className="w-full mt-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400">जन्म तिथि (DOB) *</label>
                  <input
                    type="date"
                    required
                    value={formData.dateOfBirth}
                    onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
                    className="w-full mt-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-100"
                  />
                </div>
                <div>
                  <label className="text-slate-400">प्रवेश कक्षा *</label>
                  <input
                    type="text"
                    required
                    value={formData.admissionClass}
                    onChange={(e) => setFormData({ ...formData, admissionClass: e.target.value })}
                    className="w-full mt-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400">सम्पर्क दूरभाष (Phone) *</label>
                  <input
                    type="text"
                    required
                    value={formData.contactPhone}
                    onChange={(e) => setFormData({ ...formData, contactPhone: e.target.value })}
                    className="w-full mt-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-100"
                  />
                </div>
                <div>
                  <label className="text-slate-400">समग्र ID / Samagra ID</label>
                  <input
                    type="text"
                    value={formData.samagraId}
                    onChange={(e) => setFormData({ ...formData, samagraId: e.target.value })}
                    className="w-full mt-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-100"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="px-4 py-1.5 rounded-lg bg-slate-800 text-slate-300"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold"
                >
                  {saving ? 'पंजीयन हो रहा...' : 'पंजीयन पूर्ण करें'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Issue TC Modal */}
      {showTcModal && selectedScholar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 p-6 shadow-2xl text-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-bold text-slate-100 flex items-center space-x-2">
                <FileText className="w-4 h-4 text-amber-400" />
                <span>स्थानांतरण प्रमाण-पत्र (Issue Transfer Certificate)</span>
              </h3>
              <button onClick={() => setShowTcModal(false)} className="text-slate-400 hover:text-slate-200">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1">
              <div className="text-slate-400">छात्र: <span className="font-semibold text-slate-200">{selectedScholar.first_name} {selectedScholar.last_name}</span></div>
              <div className="text-slate-400">पंजी क्रमांक: <span className="font-mono text-amber-400">{selectedScholar.scholar_number}</span></div>
              <div className="text-slate-400">कक्षा: <span className="text-slate-300">{selectedScholar.current_class}</span></div>
            </div>

            <form onSubmit={handleIssueTc} className="space-y-3">
              <div>
                <label className="text-slate-400">विद्यालय छोड़ने का कारण (Reason for Leaving)</label>
                <input
                  type="text"
                  required
                  value={tcFormData.reasonForLeaving}
                  onChange={(e) => setTcFormData({ ...tcFormData, reasonForLeaving: e.target.value })}
                  className="w-full mt-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-100"
                />
              </div>

              <div>
                <label className="text-slate-400">आचरण एवं चरित्र (Conduct & Character)</label>
                <input
                  type="text"
                  required
                  value={tcFormData.conductAndCharacter}
                  onChange={(e) => setTcFormData({ ...tcFormData, conductAndCharacter: e.target.value })}
                  className="w-full mt-1 px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-slate-100"
                />
              </div>

              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="checkbox"
                  id="dues"
                  checked={tcFormData.isDuesCleared}
                  onChange={(e) => setTcFormData({ ...tcFormData, isDuesCleared: e.target.checked })}
                  className="rounded border-slate-800"
                />
                <label htmlFor="dues" className="text-emerald-400 text-[11px]">
                  प्रमाणित किया जाता है कि छात्र पर कोई शुल्क या पुस्तकालय बकाया नहीं है।
                </label>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowTcModal(false)}
                  className="px-4 py-1.5 rounded-lg bg-slate-800 text-slate-300"
                >
                  रद्द करें
                </button>
                <button
                  type="submit"
                  disabled={saving || !tcFormData.isDuesCleared}
                  className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold"
                >
                  {saving ? 'TC जारी हो रहा...' : 'TC जारी करें'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Official Printable Transfer Certificate Modal */}
      {showPrintModal && issuedTcData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto">
          <div className="relative w-full max-w-2xl rounded-2xl bg-white text-slate-900 p-8 shadow-2xl my-8 font-serif">
            <div className="flex justify-between items-start border-b-2 border-slate-900 pb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900 uppercase tracking-wide">
                  आदित्य अन्वेषण विद्यापीठ एवं गुरुकुल
                </h2>
                <p className="text-xs text-slate-600 font-sans">
                  NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
                </p>
                <p className="text-xs text-slate-600 font-sans">
                  संवैधानिक शाला पंजीयन क्रमांक: MP/SCH/2026/087
                </p>
              </div>
              <button
                onClick={() => setShowPrintModal(false)}
                className="text-slate-500 hover:text-slate-900 print:hidden"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="text-center my-4">
              <h3 className="text-base font-bold border-b border-slate-400 inline-block px-4 pb-0.5">
                स्थानांतरण प्रमाण-पत्र / TRANSFER CERTIFICATE
              </h3>
            </div>

            <div className="grid grid-cols-2 text-xs font-sans gap-2 mb-4">
              <div>क्रमांक / TC No: <strong className="font-mono">{issuedTcData.tc_number}</strong></div>
              <div className="text-right">निर्गत तिथि / Issue Date: <strong className="font-mono">{issuedTcData.issue_date}</strong></div>
              <div>पंजी क्रमांक / Scholar No: <strong className="font-mono">{issuedTcData.scholar?.scholar_number}</strong></div>
              <div className="text-right">पुस्तक क्रमांक / Book No: <strong>{issuedTcData.book_number || '01'}</strong></div>
            </div>

            <div className="text-xs leading-relaxed space-y-2 border-t border-slate-300 pt-3">
              <p>1. छात्र का नाम / Name of Pupil: <strong>{issuedTcData.scholar?.first_name} {issuedTcData.scholar?.last_name || ''}</strong></p>
              <p>2. पिता का नाम / Father&apos;s Name: <strong>{issuedTcData.scholar?.father_name}</strong></p>
              <p>3. माता का नाम / Mother&apos;s Name: <strong>{issuedTcData.scholar?.mother_name}</strong></p>
              <p>4. जन्म तिथि / Date of Birth: <strong>{issuedTcData.scholar?.date_of_birth?.slice(0, 10)}</strong></p>
              <p>5. अंतिम उत्तीर्ण कक्षा / Last Class Studied: <strong>{issuedTcData.last_class_studied || issuedTcData.scholar?.current_class}</strong></p>
              <p>6. विद्यालय छोड़ने का कारण / Reason for Leaving: <strong>{issuedTcData.reason_for_leaving}</strong></p>
              <p>7. सामान्य आचरण / Conduct: <strong>{issuedTcData.conduct_and_character || 'उत्कृष्ट (Good)'}</strong></p>
              <p>8. समस्त शुल्क समाशोधित / School Dues Paid: <strong>हाँ / Fully Cleared</strong></p>
            </div>

            {/* Cryptographic anti-fraud badge */}
            <div className="my-6 p-2.5 rounded border border-emerald-600 bg-emerald-50 text-[10px] font-sans flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1">
              <div className="flex items-center space-x-1.5 text-emerald-800">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>डिजिटल रूप से सत्यापित एवं क्रिप्टोग्राफिक हैश द्वारा सुरक्षित। सत्यापन: <strong className="font-mono">/verify-tc?tc={issuedTcData.tc_number}</strong></span>
              </div>
              <span className="font-mono text-slate-500 text-[9px]">{issuedTcData.verification_hash?.slice(0, 24)}...</span>
            </div>

            {/* Signature blocks */}
            <div className="flex justify-between items-end pt-12 text-xs font-sans">
              <div className="text-center">
                <div className="border-t border-slate-400 w-32 pt-1 font-semibold">कक्षाध्यापक</div>
                <div className="text-[10px] text-slate-500">Class Teacher</div>
              </div>
              <div className="text-center">
                <div className="border-t border-slate-400 w-32 pt-1 font-semibold">कार्यालय अधीक्षक</div>
                <div className="text-[10px] text-slate-500">Superintendent</div>
              </div>
              <div className="text-center">
                <div className="border-t border-slate-400 w-36 pt-1 font-semibold">प्राचार्य / प्रधानाचार्य</div>
                <div className="text-[10px] text-slate-500">Principal Seal & Sign</div>
              </div>
            </div>

            <div className="mt-6 flex justify-end space-x-2 print:hidden font-sans">
              <button
                onClick={() => window.print()}
                className="flex items-center space-x-1 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>प्रिंट करें / Download PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

