import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import apiClient from '../api';

function ProductsListPage({ user }) {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchProducts = async () => {
    try {
      const response = await apiClient.get('/products');
      // Бэкенд возвращает { products: [...] }
      setProducts(response.data.products || []);
    } catch (err) {
      setError('Не удалось загрузить товары');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Удалить товар?')) return;
    try {
      await apiClient.delete(`/products/${id}`);
      fetchProducts();
    } catch (err) {
      alert('Ошибка удаления');
    }
  };

  if (loading) return <div className="loading">Загрузка товаров...</div>;
  if (error) return <div className="error">{error}</div>;

  const canCreate = user?.role === 'seller' || user?.role === 'admin';
  const canEdit = user?.role === 'seller' || user?.role === 'admin';
  const canDelete = user?.role === 'admin';

  return (
    <div>
      <h2>Товары</h2>
      {canCreate && (
        <Link to="/products/new" className="button">
          ➕ Создать новый товар
        </Link>
      )}
      {products.length === 0 ? (
        <p>Товаров пока нет.</p>
      ) : (
        <ul>
          {products.map(product => (
            <li key={product.id}>
              <div>
                <Link to={`/products/${product.id}`}>
                  <strong>{product.title || 'Без названия'}</strong>
                </Link>
                <br />
                <small>Категория: {product.category || 'Нет категории'}</small>
                <br />
                <small>Цена: {product.price || '0'} руб.</small>
              </div>
              <div>
                {canEdit && (
                  <Link to={`/products/edit/${product.id}`} className="button small">
                    ✏️ Редактировать
                  </Link>
                )}
                {canDelete && (
                  <button
                    className="button small danger"
                    onClick={() => handleDelete(product.id)}
                  >
                    Удалить
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default ProductsListPage;