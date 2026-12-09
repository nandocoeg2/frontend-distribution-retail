import React from 'react';
import ImageUpload from '@/components/common/ImageUpload';

const CompanyForm = ({
  formData,
  handleInputChange,
  handleSubmit,
  closeModal,
  isEdit = false,
  logo,
  onLogoChange,
  onLogoRemove,
  // Signature props
  signatureImage,
  onSignatureImageChange,
  onSignatureImageRemove,
  // Invoice Signature props
  signatureInvoiceImage,
  onSignatureInvoiceImageChange,
  onSignatureInvoiceImageRemove
}) => {
  return (
    <form onSubmit={handleSubmit}>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        {/* Logo Upload Section */}
        <div>
          <ImageUpload
            label="Company Logo"
            image={logo}
            onImageChange={onLogoChange}
            onImageRemove={onLogoRemove}
          />
          <label className="mt-3 block text-sm font-medium text-gray-700">
            Ukuran logo invoice ({formData.invoice_logo_scale ?? 100}%)
            <input
              type="range"
              name="invoice_logo_scale"
              min={50}
              max={300}
              value={formData.invoice_logo_scale ?? 100}
              onChange={handleInputChange}
              className="block w-full"
            />
          </label>
        </div>

        {/* Signature SJ Upload Section */}
        <div>
          <ImageUpload
            label="Surat Jalan Signature"
            image={signatureImage}
            onImageChange={onSignatureImageChange}
            onImageRemove={onSignatureImageRemove}
          />
          <label className="mt-3 block text-sm font-medium text-gray-700">
            Ukuran tanda tangan surat jalan ({formData.signature_surat_jalan_scale ?? 100}%)
            <input
              type="range"
              name="signature_surat_jalan_scale"
              min={50}
              max={300}
              value={formData.signature_surat_jalan_scale ?? 100}
              onChange={handleInputChange}
              className="block w-full"
            />
          </label>
        </div>

        {/* Signature Invoice Upload Section */}
        <div>
          <ImageUpload
            label="Invoice Signature"
            image={signatureInvoiceImage}
            onImageChange={onSignatureInvoiceImageChange}
            onImageRemove={onSignatureInvoiceImageRemove}
          />
          <label className="mt-3 block text-sm font-medium text-gray-700">
            Ukuran tanda tangan invoice ({formData.signature_invoice_scale ?? 100}%)
            <input
              type="range"
              name="signature_invoice_scale"
              min={50}
              max={300}
              value={formData.signature_invoice_scale ?? 100}
              onChange={handleInputChange}
              className="block w-full"
            />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Company Code *</label>
          <input
            type="text"
            name="kode_company"
            value={formData.kode_company}
            onChange={handleInputChange}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="e.g., COMP001"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Kode Company Surat</label>
          <input
            type="text"
            name="kode_company_surat"
            value={formData.kode_company_surat || ''}
            onChange={handleInputChange}
            maxLength={5}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="cth. ABCDE"
          />

        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Surat Jalan Signature Name</label>
          <input
            type="text"
            name="signature_surat_jalan_nama"
            value={formData.signature_surat_jalan_nama || ''}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="cth. Ahmad Fauzi"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Invoice Signature Name</label>
          <input
            type="text"
            name="signature_invoice_nama"
            value={formData.signature_invoice_nama || ''}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="cth. Siti Rahayu"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Company Name *</label>
          <input
            type="text"
            name="nama_perusahaan"
            value={formData.nama_perusahaan}
            onChange={handleInputChange}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="cth. PT Distribusi Nusantara"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
          <input
            type="text"
            name="alamat"
            value={formData.alamat}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="cth. Jl. Sudirman No. 1, Jakarta"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Account Number</label>
          <input
            type="text"
            name="no_rekening"
            value={formData.no_rekening}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="cth. 1234567890"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Bank</label>
          <input
            type="text"
            name="bank"
            value={formData.bank}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="cth. BCA"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Bank Account Name</label>
          <input
            type="text"
            name="bank_account_name"
            value={formData.bank_account_name}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="cth. PT Distribusi Nusantara"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Bank Branch</label>
          <input
            type="text"
            name="bank_cabang"
            value={formData.bank_cabang}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="cth. KCP Sudirman"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
          <input
            type="text"
            name="telp"
            value={formData.telp}
            onChange={handleInputChange}
            inputMode="tel"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="cth. 021-5551234"
          />
        </div>



        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
          <input
            type="email"
            name="email"
            value={formData.email}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="cth. info@company.com"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Main Director</label>
          <input
            type="text"
            name="direktur_utama"
            value={formData.direktur_utama}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="cth. Budi Santoso"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Contact Person TTF</label>
          <input
            type="text"
            name="contact_person_ttf"
            value={formData.contact_person_ttf || ''}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="cth. Nama PIC TTF"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">NPWP</label>
          <input
            type="text"
            name="npwp"
            value={formData.npwp}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="e.g., 01.234.567.8-901.000"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">ID TKU</label>
          <input
            type="text"
            name="id_tku"
            value={formData.id_tku || ''}
            onChange={handleInputChange}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            placeholder="cth. 0000000000000000"
          />

        </div>
      </div>

      <div className="mt-6 flex justify-end space-x-3">
        <button
          type="button"
          onClick={closeModal}
          className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-200 rounded-md hover:bg-gray-300"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700"
        >
          {isEdit ? 'Save Changes' : 'Add Company'}
        </button>
      </div>
    </form>
  );
};

export default CompanyForm;

