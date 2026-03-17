import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import PrivateRoute from './components/PrivateRoute';
import HomePage from './pages/HomePage';
import RegisterPage from './pages/RegisterPage';
import LoginPage from './pages/LoginPage';
import ProductsListPage from './pages/ProductsListPage';
import CreateProductPage from './pages/CreateProductPage';
import EditProductPage from './pages/EditProductPage';
import ProductDetailPage from './pages/ProductDetailPage';
import UsersListPage from './pages/UsersListPage';
import EditUserPage from './pages/EditUserPage';
import apiClient, { getCurrentUser } from './api';
import './App.css';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('accessToken');
      if (!token) {
        setIsAuthenticated(false);
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        const userData = await getCurrentUser();
        setUser(userData);
        setIsAuthenticated(true);
      } catch (error) {
        localStorage.removeItem('accessToken');
        localStorage.removeItem('refreshToken');
        setIsAuthenticated(false);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, []);

  if (loading) return <div className="loading">Загрузка приложения...</div>;

  return (
    <BrowserRouter>
      <Navbar 
        isAuthenticated={isAuthenticated} 
        setIsAuthenticated={setIsAuthenticated} 
        user={user}
      />
      <main className="container">
        <div className="page">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route 
              path="/login" 
              element={
                <LoginPage 
                  setIsAuthenticated={setIsAuthenticated} 
                  setUser={setUser}
                />
              } 
            />
            <Route 
              path="/products" 
              element={
                <PrivateRoute>
                  <ProductsListPage user={user} />
                </PrivateRoute>
              } 
            />
            <Route 
              path="/products/new" 
              element={
                <PrivateRoute>
                  <CreateProductPage user={user} />
                </PrivateRoute>
              } 
            />
            <Route 
              path="/products/edit/:id" 
              element={
                <PrivateRoute>
                  <EditProductPage user={user} />
                </PrivateRoute>
              } 
            />
            <Route 
              path="/products/:id" 
              element={
                <PrivateRoute>
                  <ProductDetailPage user={user} />
                </PrivateRoute>
              } 
            />
            <Route 
              path="/users" 
              element={
                <PrivateRoute>
                  <UsersListPage />
                </PrivateRoute>
              } 
            />
            <Route 
              path="/users/edit/:id" 
              element={
                <PrivateRoute>
                  <EditUserPage />
                </PrivateRoute>
              } 
            />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </div>
      </main>
    </BrowserRouter>
  );
}

export default App;