import React, { useState } from 'react';
import './BankingDashboard.css';

// Mock Data from Sprint 1
const mockCustomer = {
  id: '1a2b3c4d-5678-90ab-cdef-1234567890ab',
  firstName: 'Aziz',
  lastName: 'Abdullayev',
  phone: '+998 90 123 45 67',
  address: 'Tashkent, Yunusabad district, 4-21',
  accounts: [
    {
      accountNumber: '20201234567890123456',
      cardNumber: '8600 **** **** 1234',
      balance: 15500000.0,
      currency: 'UZS',
      status: 'ACTIVE'
    }
  ]
};

const BankingDashboard = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [customer, setCustomer] = useState(null);
  const [taskStatus, setTaskStatus] = useState('pending'); // pending, in-progress, completed
  const [score, setScore] = useState(450);

  const handleSearch = (e) => {
    e.preventDefault();
    // Simulate API search
    if (searchQuery.includes('90') || searchQuery.toLowerCase() === 'aziz') {
      setCustomer(mockCustomer);
    } else {
      setCustomer(null);
      alert("Mijoz topilmadi! (Faqat 'Aziz' yoki '90' orqali qidiring)");
    }
  };

  const handleStartTask = () => {
    setTaskStatus('in-progress');
  };

  const handleCompleteTask = () => {
    if (taskStatus === 'in-progress' && customer) {
      setTaskStatus('completed');
      setScore((prev) => prev + 150);
      alert('Vazifa muvaffaqiyatli bajarildi! +150 XP');
    } else if (!customer) {
      alert('Oldin mijoz profilini topishingiz kerak!');
    }
  };

  return (
    <div className="dashboard-container">
      {/* HEADER / GAMIFICATION WIDGET */}
      <header className="dashboard-header">
        <div className="employee-info">
          <h2>🏦 Core Banking System</h2>
          <p>Xodim: Stajyor (ID: 9912)</p>
        </div>
        
        <div className="gamification-widget">
          <div className="score-details">
            <span className="level-badge">Daraja: 2</span>
            <span className="xp-points">⭐ {score} / 1000 XP</span>
          </div>
          <div className="progress-bar-container">
            <div 
              className="progress-bar-fill" 
              style={{ width: `${(score / 1000) * 100}%` }}
            ></div>
          </div>
        </div>
      </header>

      <div className="dashboard-main">
        {/* INTERACTIVE TASK PANEL */}
        <aside className="task-panel">
          <h3>📋 Faol Vazifa</h3>
          <div className={`task-card ${taskStatus}`}>
            <h4>Yangi omonat ochish</h4>
            <p className="task-desc">
              Vazifa: Virtual mijoz (Aziz Abdullayev) ni tizimdan toping va uning nomiga yangi muddatli omonat oching.
            </p>
            <div className="task-status-label">
              Holat: <strong>{taskStatus === 'pending' ? 'Boshlanmagan' : taskStatus === 'in-progress' ? 'Jarayonda' : 'Bajarildi'}</strong>
            </div>
            
            <div className="task-actions">
              {taskStatus === 'pending' && (
                <button className="btn-primary" onClick={handleStartTask}>
                  Vazifani boshlash
                </button>
              )}
              {taskStatus === 'in-progress' && (
                <button className="btn-success" onClick={handleCompleteTask}>
                  Vazifani yakunlash
                </button>
              )}
              {taskStatus === 'completed' && (
                <button className="btn-disabled" disabled>
                  Bajarildi ✅
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* CUSTOMER LOOKUP SCREEN */}
        <section className="customer-lookup-panel">
          <h3>🔍 Mijozni qidirish (CRM)</h3>
          <form className="search-form" onSubmit={handleSearch}>
            <input 
              type="text" 
              placeholder="Telefon raqam yoki Ism kiriting..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="search-input"
            />
            <button type="submit" className="btn-search">Izlash</button>
          </form>

          {customer ? (
            <div className="customer-profile-card">
              <div className="profile-header">
                <div className="avatar">{customer.firstName.charAt(0)}{customer.lastName.charAt(0)}</div>
                <div className="profile-name">
                  <h4>{customer.firstName} {customer.lastName}</h4>
                  <p>{customer.phone}</p>
                </div>
                <span className="status-badge">Faol Mijoz</span>
              </div>
              
              <div className="profile-details">
                <div className="detail-row">
                  <span>ID:</span> <strong>{customer.id.substring(0, 8)}...</strong>
                </div>
                <div className="detail-row">
                  <span>Manzil:</span> <strong>{customer.address}</strong>
                </div>
              </div>

              <h4 className="accounts-title">Mavjud Hisoblar</h4>
              <div className="accounts-list">
                {customer.accounts.map((acc, idx) => (
                  <div key={idx} className="account-item">
                    <div className="acc-info">
                      <strong>{acc.accountNumber}</strong>
                      <span>Karta: {acc.cardNumber}</span>
                    </div>
                    <div className="acc-balance">
                      <strong>{acc.balance.toLocaleString()} {acc.currency}</strong>
                      <span className="acc-status">{acc.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="empty-state">
              <p>Mijoz ma'lumotlarini ko'rish uchun yuqoridan qidiring.</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default BankingDashboard;
