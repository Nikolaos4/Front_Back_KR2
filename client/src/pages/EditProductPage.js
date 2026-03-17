import React from 'react';
import { useParams } from 'react-router-dom';
import ProductForm from '../components/ProductForm';

function EditProductPage() {
  const { id } = useParams();
  return <ProductForm productId={id} />;
}

export default EditProductPage;