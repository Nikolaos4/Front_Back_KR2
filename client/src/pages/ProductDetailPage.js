import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import apiClient from '../api';

function ProductDetailPage({ user }) {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        const response = await apiClient.get(`/products/${id}`);
        // Бэкенд возвращает { product: {...} }
        const productData = response.data.product || response.data;
        setProduct(productData);
      } catch (err) {
        setError('Товар не найден');
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
  }, [id]);

  const handleDelete = async () => {
    if (!window.confirm('Удалить товар?')) return;
    try {
      await apiClient.delete(`/products/${id}`);
      window.location.href = '/products';
    } catch (err) {
      alert('Ошибка удаления');
    }
  };

  if (loading) return <div className="loading">Загрузка...</div>;
  if (error) return <div className="error">{error}</div>;

  const canEdit = user?.role === 'seller' || user?.role === 'admin';
  const canDelete = user?.role === 'admin';

  return (
    <div>
      <h2>{product.title}</h2>
      <p><strong>Категория:</strong> {product.category}</p>
      <p><strong>Описание:</strong> {product.description}</p>
      <p><strong>Цена:</strong> {product.price} руб.</p>
      <div className="form-actions">
        {canEdit && (
          <Link to={`/products/edit/${product.id}`} className="button">
            Редактировать
          </Link>
        )}
        {canDelete && (
          <button onClick={handleDelete} className="button danger">
            Удалить
          </button>
        )}
        <Link to="/products" className="button secondary">
          Назад к списку
        </Link>
      </div>
    </div>
  );
}

export default ProductDetailPage;