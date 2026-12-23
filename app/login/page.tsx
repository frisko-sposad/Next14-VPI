'use client';

import LoginForm from './LoginForm';
import Header from '@/components/Header/header';
import React from 'react';

const LoginPage = () => {
  return (
    <div>
      <Header />
      <div className="flex justify-center pt-10">
        <LoginForm />
      </div>
    </div>
  );
};

export default LoginPage;
