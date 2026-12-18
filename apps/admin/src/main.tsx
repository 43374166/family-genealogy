import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.scss';
import './styles/textile.scss';
import './styles/machines.scss';
import './family-admin/styles.scss';
import { Provider } from 'react-redux';
import { store } from './store/store';
import 'virtual:uno.css';
import './utils/objectExtensions'
import 'prop-for-that/auto';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Provider store={store}>
      <BrowserRouter basename="/admin">
        <App />
      </BrowserRouter>
    </Provider>
  </React.StrictMode>
);
