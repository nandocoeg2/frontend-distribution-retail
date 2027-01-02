import React, { useState, useEffect } from 'react';
import UserForm from '@/components/users/UserForm';
import CompanyAccessChecklist from '@/components/users/CompanyAccessChecklist';
import userService from '@/services/userService';
import toastService from '@/services/toastService';
import useRoleManagement from '@/hooks/useRoleManagement';
import { XMarkIcon } from '@heroicons/react/24/outline';

const EditUserModal = ({ show, onClose, user, onUserUpdated, handleAuthError, canManageCompanyAccess: canManageProp = true }) => {
  const { roles } = useRoleManagement();
  const [formData, setFormData] = useState({
    username: '',
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    roleId: '',
    isActive: true,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setFormData({
        username: user.username || '',
        firstName: user.firstName || '',
        lastName: user.lastName || '',
        email: user.email || '',
        password: '', // Don't pre-fill password for security
        roleId: user.roleId || '',
        isActive: user.isActive !== undefined ? user.isActive : true,
      });
    }
  }, [user]);

  // Company access: the backend only allows admins / super admins (others get 403 and the checklist is hidden).
  const [forbidden, setForbidden] = useState(false);
  const canManageCompanyAccess = canManageProp && !forbidden;
  const [companies, setCompanies] = useState(null);
  const [selectedCompanies, setSelectedCompanies] = useState(() => new Set());
  const [initialCompanies, setInitialCompanies] = useState(() => new Set());
  const [companiesLoading, setCompaniesLoading] = useState(false);
  const [companiesError, setCompaniesError] = useState('');

  useEffect(() => {
    if (!show || !user || !canManageCompanyAccess) return undefined;
    let cancelled = false;
    setCompanies(null);
    setCompaniesError('');
    setCompaniesLoading(true);
    userService.getCompanyAccess(user.id).then((data) => {
      if (cancelled) return;
      const ids = new Set(data.filter((c) => c.hasAccess).map((c) => c.id));
      setCompanies(data);
      setSelectedCompanies(ids);
      setInitialCompanies(ids);
    }).catch((err) => {
      if (cancelled) return;
      const message = err.response?.data?.error?.message || err.response?.data?.message || err.message || '';
      if (err.response?.status === 403 || /forbidden/i.test(message)) {
        setForbidden(true); // not an admin: hide the checklist
      } else {
        setCompaniesError(message || 'Gagal memuat akses company.');
      }
    }).finally(() => {
      if (!cancelled) setCompaniesLoading(false);
    });
    return () => { cancelled = true; };
  }, [show, user, canManageCompanyAccess]);

  const toggleCompany = (id) => {
    setSelectedCompanies((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAllCompanies = () => {
    setSelectedCompanies(
      selectedCompanies.size === companies.length ? new Set() : new Set(companies.map((c) => c.id))
    );
  };

  const companiesDirty = Boolean(companies)
    && (selectedCompanies.size !== initialCompanies.size
      || [...selectedCompanies].some((id) => !initialCompanies.has(id)));

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({ 
      ...prev, 
      [name]: type === 'checkbox' ? checked : value 
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (companiesDirty && selectedCompanies.size === 0) {
      toastService.error('Pilih minimal satu company.');
      return;
    }
    setIsSubmitting(true);

    // Remove empty password field if not provided
    const userData = { ...formData };
    if (!userData.password) {
      delete userData.password;
    }

    // Remove empty fields
    const filteredData = Object.fromEntries(
      Object.entries(userData).filter(([_, value]) => value !== '')
    );

    try {
      await userService.updateUser(user.id, filteredData);
      if (companiesDirty) {
        try {
          await userService.setCompanyAccess(user.id, [...selectedCompanies]);
          setInitialCompanies(new Set(selectedCompanies));
        } catch (accessErr) {
          toastService.error(
            accessErr.response?.data?.error?.message || accessErr.response?.data?.message || 'User tersimpan, tetapi akses company gagal disimpan.'
          );
          return;
        }
      }
      toastService.success('User updated successfully');
      onUserUpdated();
    } catch (err) {
      // handleAuthError selalu logout, jadi hanya dipanggil kalau sesi habis.
      if (err.response?.status === 401) {
        handleAuthError?.();
        return;
      }
      const errorMessage = err.response?.data?.error?.message || err.response?.data?.message || 'Failed to update user';
      toastService.error(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!show || !user) {
    return null;
  }

  return (
    <div className='fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50 p-4'>
      <div className='bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col'>
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Edit User</h2>
            <p className="text-sm text-gray-600">Update user information</p>
          </div>
          <button 
            onClick={onClose} 
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <XMarkIcon className="w-6 h-6 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6">
          <UserForm 
            formData={formData} 
            handleInputChange={handleInputChange} 
            handleSubmit={handleSubmit} 
            closeModal={onClose} 
            isSubmitting={isSubmitting}
            roles={roles}
            passwordOptional
          >
            {canManageCompanyAccess && (
              <CompanyAccessChecklist
                companies={companies}
                selected={selectedCompanies}
                onToggle={toggleCompany}
                onToggleAll={toggleAllCompanies}
                loading={companiesLoading}
                error={companiesError}
                disabled={isSubmitting}
              />
            )}
          </UserForm>
        </div>
      </div>
    </div>
  );
};

export default EditUserModal;
