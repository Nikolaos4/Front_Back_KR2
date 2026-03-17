import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../api';

function ProductForm({ productId, initialData }) {
  const [formData, setFormData] = useState({
    title: '',
    category: '',
    description: '',
    price: '',
  });
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    if (initialData) {
      setFormData(initialData);
    } else if (productId) {
      const fetchProduct = async () => {
        try {
          const response = await apiClient.get(`/products/${productId}`);
          setFormData(response.data);
        } catch (err) {
          setError('Не удалось загрузить товар');
        }
      };
      fetchProduct();
    }
  }, [productId, initialData]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (productId) {
        await apiClient.put(`/products/${productId}`, formData);
        navigate(`/products/${productId}`);
      } else {
        const response = await apiClient.post('/products', formData);
        navigate(`/products/${response.data.id}`);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Ошибка сохранения');
    }
  };

  return (
    <div>
      <h2>{productId ? 'Редактировать товар' : 'Создать товар'}</h2>
      {error && <div className="error">{error}</div>}
      <form onSubmit={handleSubmit}>
        <div>
          <label>Название:</label>
          <input type="text" name="title" value={formData.title} onChange={handleChange} required />
        </div>
        <div>
          <label>Категория:</label>
          <input type="text" name="category" value={formData.category} onChange={handleChange} required />
        </div>
        <div>
          <label>Описание:</label>
          <textarea name="description" value={formData.description} onChange={handleChange} required />
        </div>
        <div>
          <label>Цена:</label>
          <input type="text" name="price" value={formData.price} onChange={handleChange} required />
        </div>
        <button type="submit">Сохранить</button>
        <button type="button" onClick={() => navigate(-1)}>Отмена</button>
      </form>
    </div>
  );
}

export default ProductForm;