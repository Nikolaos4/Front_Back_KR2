import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient, { getCurrentUser } from '../api';

function LoginPage({ setIsAuthenticated, setUser }) {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    try {
      // 1. Отправляем запрос на логин
      const response = await apiClient.post('/auth/login', formData);
      const { accessToken, refreshToken } = response.data;
      
      // 2. Сохраняем токены
      localStorage.setItem('accessToken', accessToken);
      localStorage.setItem('refreshToken', refreshToken);
      
      // 3. Получаем данные пользователя
      const userData = await getCurrentUser();
      
      // 4. Обновляем состояние в App
      setUser(userData);
      setIsAuthenticated(true);
      
      // 5. Перенаправляем на главную
      navigate('/');
    } catch (err) {
      if (err.response?.status === 403) {
        setError('Аккаунт заблокирован. Обратитесь к администратору.');
      } else {
        setError(err.response?.data?.error || 'Ошибка входа');
      }
    }
  };

  return (
    <div>
      <h2>Вход в систему</h2>
      {error && <div className="error">{error}</div>}
      <form onSubmit={handleSubmit}>
        <div>
          <label>Email:</label>
          <input 
            type="email" 
            name="email" 
            value={formData.email} 
            onChange={handleChange} 
            required 
          />
        </div>
        <div>
          <label>Пароль:</label>
          <input 
            type="password" 
            name="password" 
            value={formData.password} 
            onChange={handleChange} 
            required 
          />
        </div>
        <button type="submit">Войти</button>
      </form>
    </div>
  );
}

export default LoginPage;