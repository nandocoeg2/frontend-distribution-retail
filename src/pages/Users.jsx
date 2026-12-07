import React, { useState } from 'react';
import useUsers from '@/hooks/useUsersPage';
import UserTable from '@/components/users/UserTable';
import UserSearch from '@/components/users/UserSearch';
import AddUserModal from '@/components/users/AddUserModal';
import EditUserModal from '@/components/users/EditUserModal';
import ViewUserModal from '@/components/users/ViewUserModal';
import UserCompanyAccessModal from '@/components/users/UserCompanyAccessModal';
import authService from '@/services/authService';
import HeroIcon from '../components/atoms/HeroIcon.jsx';
import { ConfirmationDialog } from '@/components/ui';

const Users = () => {
  const {
    users,
    pagination,
    loading,
    error,
    searchQuery,
    activeSearchQuery,
    searchLoading,
    handleSearchChange,
    handleSearchSubmit,
    handlePageChange,
    handleLimitChange,
    deleteUser,
    deleteUserConfirmation,
    fetchUsers,
    handleAuthError
  } = useUsers();

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [viewingUser, setViewingUser] = useState(null);
  const [companyAccessUser, setCompanyAccessUser] = useState(null);
  const roleName = authService.getUserData()?.role?.name?.toLowerCase();
  const canGrantCompanyAccess = roleName === 'admin' || roleName === 'super admin';

  const openAddModal = () => setShowAddModal(true);
  const closeAddModal = () => setShowAddModal(false);

  const openEditModal = (user) => {
    setEditingUser(user);
    setShowEditModal(true);
  };
  const closeEditModal = () => {
    setEditingUser(null);
    setShowEditModal(false);
  };

  const openViewModal = (user) => {
    setViewingUser(user);
    setShowViewModal(true);
  };
  const closeViewModal = () => {
    setViewingUser(null);
    setShowViewModal(false);
  };

  const handleUserAdded = () => {
    closeAddModal();
    fetchUsers(1, pagination.itemsPerPage); // Refetch from the first page
  };

  const handleUserUpdated = () => {
    closeEditModal();
    fetchUsers(pagination.currentPage, pagination.itemsPerPage); // Refetch the current page
  };

  if (loading) {
    return (
      <div className='flex justify-center items-center h-64'>
        <div className='animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600'></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className='bg-red-50 border border-red-200 rounded-lg p-4'>
        <p className='text-red-800'>Error: {error}</p>
        <button
          onClick={() => fetchUsers()}
          className='mt-2 px-4 py-2 bg-red-600 text-white rounded hover:bg-red-700'
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className='h-full flex flex-col p-3'>
      <div className='bg-white shadow rounded-lg overflow-hidden flex-1 flex flex-col min-h-0'>
        <div className='px-3 py-3 space-y-2 flex-1 flex flex-col min-h-0'>
          <div className='flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between flex-shrink-0'>
            <div>
              <h3 className='text-sm font-semibold text-gray-900'>User List</h3>
            </div>
            <button
              onClick={openAddModal}
              className='inline-flex items-center justify-center px-2.5 py-1.5 text-xs bg-blue-600 text-white rounded hover:bg-blue-700'
            >
              <HeroIcon name='plus' className='w-4 h-4 mr-1.5' />
              Add User
            </button>
          </div>

          <UserSearch
            searchQuery={searchQuery}
            handleSearchChange={handleSearchChange}
            handleSearchSubmit={handleSearchSubmit}
            searchLoading={searchLoading}
          />

          <div className='flex-1 flex flex-col min-h-0'>
            <UserTable
              users={users}
              pagination={pagination}
              onPageChange={handlePageChange}
              onLimitChange={handleLimitChange}
              onEdit={openEditModal}
              onDelete={deleteUser}
              onView={openViewModal}
              onCompanyAccess={canGrantCompanyAccess ? setCompanyAccessUser : undefined}
              searchQuery={activeSearchQuery}
            />
          </div>
        </div>
      </div>

      <AddUserModal
        show={showAddModal}
        onClose={closeAddModal}
        onUserAdded={handleUserAdded}
        handleAuthError={handleAuthError}
      />

      <EditUserModal
        show={showEditModal}
        onClose={closeEditModal}
        user={editingUser}
        onUserUpdated={handleUserUpdated}
        handleAuthError={handleAuthError}
      />

      <ViewUserModal
        show={showViewModal}
        onClose={closeViewModal}
        user={viewingUser}
      />

      {companyAccessUser && (
        <UserCompanyAccessModal
          key={companyAccessUser.id}
          user={companyAccessUser}
          onClose={() => setCompanyAccessUser(null)}
        />
      )}

      {/* Confirmation Dialog */}
      <ConfirmationDialog
        show={deleteUserConfirmation.showConfirm}
        onClose={deleteUserConfirmation.hideDeleteConfirmation}
        onConfirm={deleteUserConfirmation.confirmDelete}
        title={deleteUserConfirmation.title}
        message={deleteUserConfirmation.message}
        type="danger"
        confirmText="Hapus"
        cancelText="Batal"
        loading={deleteUserConfirmation.loading}
      />
    </div>
  );
};

export default Users;
