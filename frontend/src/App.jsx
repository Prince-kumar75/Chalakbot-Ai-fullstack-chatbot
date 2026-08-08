import React, { useState, useEffect } from 'react';
import AuthPages from './pages/AuthPages.jsx';
import ChatDashboard from './pages/ChatDashboard.jsx';
import { authService } from './services/api';

export default function App() {
  const [authenticated, setAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  // Verify auth token on initial mount
  useEffect(() => {
    const checkAuth = () => {
      const isAuth = authService.isAuthenticated();
      setAuthenticated(isAuth);
      setLoading(false);
    };
    checkAuth();
  }, []);

  const handleAuthSuccess = () => {
    setAuthenticated(true);
  };

  const handleLogout = () => {
    setAuthenticated(false);
  };

  if (loading) {
    return (
      <div style={styles.loadingContainer}>
        <div className="typing-indicator">
          <div className="typing-dot" style={{ width: '10px', height: '10px' }}></div>
          <div className="typing-dot" style={{ width: '10px', height: '10px' }}></div>
          <div className="typing-dot" style={{ width: '10px', height: '10px' }}></div>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.appWrapper}>
      {authenticated ? (
        <ChatDashboard onLogout={handleLogout} />
      ) : (
        <AuthPages onAuthSuccess={handleAuthSuccess} />
      )}
    </div>
  );
}

const styles = {
  loadingContainer: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    width: '100vw',
    height: '100vh',
    backgroundColor: '#0a0a0c',
  },
  appWrapper: {
    width: '100%',
    height: '100%',
    overflow: 'hidden',
  }
};
