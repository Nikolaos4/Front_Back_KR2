import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../api';

function UsersListPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchUsers = async () => {
    try {
      const response = await apiClient.get('/users');
      // Бэкенд возвращает { users: [...] }
      setUsers(response.data.users || []);
    } catch (err) {
      console.error('Ошибка загрузки пользователей:', err);
      setError('Не удалось загрузить пользователей');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleBlockUser = async (userId) => {
    if (!window.confirm('Заблокировать этого пользователя?')) return;
    try {
      await apiClient.delete(`/users/${userId}`); // DELETE = блокировка
      fetchUsers(); // обновляем список
    } catch (err) {
      alert('Ошибка при блокировке');
    }
  };

  if (loading) return <div className="loading">Загрузка пользователей...</div>;
  if (error) return <div className="error">{error}</div>;

  return (
    <div>
      <h2>Управление пользователями</h2>
      {users.length === 0 ? (
        <p>Пользователей пока нет</p>
      ) : (
        <table className="users-table">
          <thead>
            <tr>
              <th>Email</th>
              <th>Имя</th>
              <th>Фамилия</th>
              <th>Роль</th>
              <th>Статус</th>
              <th>Действия</th>
            </tr>
          </thead>
          <tbody>
            {users.map(user => (
              <tr key={user.id} className={user.blocked ? 'blocked-row' : ''}>
                <td>{user.email}</td>
                <td>{user.first_name || '-'}</td>
                <td>{user.last_name || '-'}</td>
                <td>
                  <span className={`role-badge role-${user.role}`}>
                    {user.role === 'admin' && 'Администратор'}
                    {user.role === 'seller' && 'Продавец'}
                    {user.role === 'user' && 'Пользователь'}
                  </span>
                </td>
                <td>
                  {user.blocked ? (
                    <span className="status-blocked">🔴 Заблокирован</span>
                  ) : (
                    <span className="status-active">🟢 Активен</span>
                  )}
                </td>
                <td className="actions">
                  <Link to={`/users/edit/${user.id}`} className="button small">
                    ✏️ Редактировать
                  </Link>
                  {!user.blocked && user.role !== 'admin' && (
                    <button 
                      className="button small danger" 
                      onClick={() => handleBlockUser(user.id)}
                    >
                      🔒 Блокировать
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default UsersListPage;