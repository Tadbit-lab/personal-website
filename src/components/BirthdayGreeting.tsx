import { useState, useEffect } from 'react';
import { useAuth } from '../auth/AuthContext';
import './birthday.css';

export default function BirthdayGreeting() {
  const { currentUser } = useAuth();
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!currentUser?.email) return;

    const email = currentUser.email.toLowerCase();
    const isTargetUser = email === 'vironrazia01@gmail.com';

    const now = new Date();
    // Month index 9 = October in JavaScript Date
    const isOct9 = now.getMonth() === 9 && now.getDate() === 9;
    const isPreview = new URLSearchParams(window.location.search).get('previewBirthday') === 'true';

    if ((isTargetUser && isOct9) || isPreview) {
      const dismissed = sessionStorage.getItem('birthday_greeting_dismissed');
      if (!dismissed) {
        setShow(true);
      }
    }
  }, [currentUser]);

  if (!show) return null;

  const handleDismiss = () => {
    sessionStorage.setItem('birthday_greeting_dismissed', 'true');
    setShow(false);
  };

  return (
    <div className="birthday-overlay">
      <div className="birthday-card">
        <div className="birthday-ambient-glow" />
        <div className="birthday-badge">VIP CELEBRATION</div>
        <h1 className="birthday-title">Happy Birthday Cutie</h1>
        <p className="birthday-message">
          Wishing you an incredible birthday filled with joy! Your VIP Admin access and privileges are fully active.
        </p>
        <button className="birthday-dismiss-btn" onClick={handleDismiss}>
          Thank You!
        </button>
      </div>
    </div>
  );
}
