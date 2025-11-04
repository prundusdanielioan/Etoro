const { useState, useEffect } = React;

const API_URL = 'http://localhost:3001/api';

function CalendarPicker({ selectedDate, onDateChange }) {
  const [showCalendar, setShowCalendar] = useState(false);
  const [currentMonth, setCurrentMonth] = useState(selectedDate.getMonth());
  const [currentYear, setCurrentYear] = useState(selectedDate.getFullYear());

  const monthNames = [
    'Ianuarie', 'Februarie', 'Martie', 'Aprilie', 'Mai', 'Iunie',
    'Iulie', 'August', 'Septembrie', 'Octombrie', 'Noiembrie', 'Decembrie'
  ];

  const daysInMonth = (month, year) => {
    return new Date(year, month + 1, 0).getDate();
  };

  const firstDayOfMonth = (month, year) => {
    const day = new Date(year, month, 1).getDay();
    // Convert Sunday (0) to 7, then subtract 1 to make Monday (1) = 0
    return day === 0 ? 6 : day - 1;
  };

  const formatDate = (date) => {
    const day = date.getDate().toString().padStart(2, '0');
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const year = date.getFullYear();
    return `${day}.${month}.${year}`;
  };

  const handleDateSelect = (day) => {
    const newDate = new Date(currentYear, currentMonth, day);
    onDateChange(newDate);
    setShowCalendar(false);
  };

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear(currentYear - 1);
    } else {
      setCurrentMonth(currentMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear(currentYear + 1);
    } else {
      setCurrentMonth(currentMonth + 1);
    }
  };

  const today = new Date();
  const days = [];
  const daysCount = daysInMonth(currentMonth, currentYear);
  const startDay = firstDayOfMonth(currentMonth, currentYear);

  // Empty cells for days before month starts
  for (let i = 0; i < startDay; i++) {
    days.push(null);
  }

  // Days of the month
  for (let day = 1; day <= daysCount; day++) {
    days.push(day);
  }

  const isSelected = (day) => {
    return selectedDate.getDate() === day &&
           selectedDate.getMonth() === currentMonth &&
           selectedDate.getFullYear() === currentYear;
  };

  const isToday = (day) => {
    return today.getDate() === day &&
           today.getMonth() === currentMonth &&
           today.getFullYear() === currentYear;
  };

  useEffect(() => {
    setCurrentMonth(selectedDate.getMonth());
    setCurrentYear(selectedDate.getFullYear());
  }, [selectedDate]);

  return (
    <div className="calendar-picker">
      <div 
        className="calendar-input"
        onClick={() => setShowCalendar(!showCalendar)}
      >
        <input
          type="text"
          value={formatDate(selectedDate)}
          readOnly
          placeholder="Selectează data"
        />
        <span className="calendar-icon">📅</span>
      </div>
      
      {showCalendar && (
        <>
          <div className="calendar-overlay" onClick={() => setShowCalendar(false)}></div>
          <div className="calendar-dropdown">
            <div className="calendar-header">
              <button onClick={handlePrevMonth} className="calendar-nav-btn">‹</button>
              <div className="calendar-month-year">
                {monthNames[currentMonth]} {currentYear}
              </div>
              <button onClick={handleNextMonth} className="calendar-nav-btn">›</button>
            </div>
            <div className="calendar-weekdays">
              <div>Lu</div>
              <div>Ma</div>
              <div>Mi</div>
              <div>Jo</div>
              <div>Vi</div>
              <div>Sa</div>
              <div>Du</div>
            </div>
            <div className="calendar-days">
              {days.map((day, index) => {
                if (day === null) {
                  return <div key={index} className="calendar-day empty"></div>;
                }
                return (
                  <div
                    key={index}
                    className={`calendar-day ${isSelected(day) ? 'selected' : ''} ${isToday(day) ? 'today' : ''}`}
                    onClick={() => handleDateSelect(day)}
                  >
                    {day}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function App() {
  const [entries, setEntries] = useState([]);
  const [totalStats, setTotalStats] = useState({ total_profit: 0, total_start: 0, total_end: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [filter, setFilter] = useState('all'); // 'all', 'current_month', 'last_month', 'custom'
  const [customStartDate, setCustomStartDate] = useState('');
  const [customEndDate, setCustomEndDate] = useState('');
  const [formData, setFormData] = useState({
    suma_inceput: '',
    suma_sfarsit: ''
  });

  const monthNames = [
    'Ianuarie', 'Februarie', 'Martie', 'Aprilie', 'Mai', 'Iunie',
    'Iulie', 'August', 'Septembrie', 'Octombrie', 'Noiembrie', 'Decembrie'
  ];

  useEffect(() => {
    fetchData();
  }, [filter, customStartDate, customEndDate]);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      let url = `${API_URL}/entries?filter=${filter}`;
      let statsUrl = `${API_URL}/profit/total?filter=${filter}`;
      
      if (filter === 'custom' && customStartDate && customEndDate) {
        const start = new Date(customStartDate);
        const end = new Date(customEndDate);
        
        url += `&startYear=${start.getFullYear()}&startMonth=${start.getMonth() + 1}&startDay=${start.getDate()}`;
        url += `&endYear=${end.getFullYear()}&endMonth=${end.getMonth() + 1}&endDay=${end.getDate()}`;
        
        statsUrl += `&startYear=${start.getFullYear()}&startMonth=${start.getMonth() + 1}&startDay=${start.getDate()}`;
        statsUrl += `&endYear=${end.getFullYear()}&endMonth=${end.getMonth() + 1}&endDay=${end.getDate()}`;
      }
      
      const [entriesRes, statsRes] = await Promise.all([
        fetch(url),
        fetch(statsUrl)
      ]);
      
      if (!entriesRes.ok || !statsRes.ok) {
        throw new Error('Eroare la încărcarea datelor');
      }
      
      const entriesData = await entriesRes.json();
      const statsData = await statsRes.json();
      
      // Ensure we have valid data
      setEntries(Array.isArray(entriesData) ? entriesData : []);
      setTotalStats({
        total_profit: parseFloat(statsData?.total_profit || 0),
        total_start: parseFloat(statsData?.total_start || 0),
        total_end: parseFloat(statsData?.total_end || 0)
      });
      setError('');
    } catch (err) {
      console.error('Fetch error:', err);
      setError('Eroare la încărcarea datelor: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDateChange = (date) => {
    setSelectedDate(date);
  };

  const handleFilterChange = (e) => {
    setFilter(e.target.value);
    if (e.target.value !== 'custom') {
      setCustomStartDate('');
      setCustomEndDate('');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      const day = selectedDate.getDate();
      const month = selectedDate.getMonth() + 1;
      const year = selectedDate.getFullYear();

      const response = await fetch(`${API_URL}/entries`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          day: day,
          month: month,
          year: year,
          suma_inceput: parseFloat(formData.suma_inceput),
          suma_sfarsit: parseFloat(formData.suma_sfarsit)
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Eroare la salvare');
      }

      const savedEntry = await response.json();
      setSuccess('Intrare salvată cu succes!');
      setFormData({
        suma_inceput: '',
        suma_sfarsit: ''
      });
      setSelectedDate(new Date());
      
      // Refresh data immediately to update statistics
      await fetchData();
      
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (year, month, day) => {
    const dateStr = `${day.toString().padStart(2, '0')}.${month.toString().padStart(2, '0')}.${year}`;
    if (!confirm(`Ești sigur că vrei să ștergi intrarea pentru ${dateStr}?`)) {
      return;
    }

    try {
      const response = await fetch(`${API_URL}/entries/${year}/${month}/${day}`, {
        method: 'DELETE'
      });

      if (!response.ok) {
        throw new Error('Eroare la ștergere');
      }

      setSuccess('Intrare ștearsă cu succes!');
      // Refresh data immediately to update statistics
      await fetchData();
      setTimeout(() => setSuccess(''), 3000);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleExport = async () => {
    try {
      let url = `${API_URL}/export/excel`;
      if (filter !== 'all') {
        url += `?filter=${filter}`;
        if (filter === 'custom' && customStartDate && customEndDate) {
          const start = new Date(customStartDate);
          const end = new Date(customEndDate);
          url += `&startYear=${start.getFullYear()}&startMonth=${start.getMonth() + 1}&startDay=${start.getDate()}`;
          url += `&endYear=${end.getFullYear()}&endMonth=${end.getMonth() + 1}&endDay=${end.getDate()}`;
        }
      }
      window.location.href = url;
    } catch (err) {
      setError('Eroare la export: ' + err.message);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(value);
  };

  const formatDate = (day, month, year) => {
    return `${day.toString().padStart(2, '0')}.${month.toString().padStart(2, '0')}.${year}`;
  };

  if (loading && entries.length === 0) {
    return (
      <div className="app">
        <div className="loading">Se încarcă...</div>
      </div>
    );
  }

  return (
    <div className="app">
      <div className="header">
        <h1>💰 Etoro - Calculator Profit Lunar</h1>
        <p>Gestionează și calculează profitul lunar</p>
      </div>

      <div className="container">
        {error && <div className="error">{error}</div>}
        {success && <div className="success">{success}</div>}

        <div className="stats-grid">
          <div className={`stat-card ${totalStats.total_profit >= 0 ? 'positive' : 'negative'}`}>
            <h3>Profit Total</h3>
            <div className="value">{formatCurrency(totalStats.total_profit || 0)}</div>
          </div>
          <div className="stat-card">
            <h3>Suma Totală Început</h3>
            <div className="value">{formatCurrency(totalStats.total_start || 0)}</div>
          </div>
          <div className="stat-card">
            <h3>Suma Totală Sfârșit</h3>
            <div className="value">{formatCurrency(totalStats.total_end || 0)}</div>
          </div>
        </div>

        <div className="form-section">
          <h2>📝 Adaugă Intrare Nouă</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group">
                <label>Data</label>
                <CalendarPicker
                  selectedDate={selectedDate}
                  onDateChange={handleDateChange}
                />
              </div>

              <div className="form-group">
                <label>Suma Început</label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.suma_inceput}
                  onChange={(e) => setFormData({ ...formData, suma_inceput: e.target.value })}
                  placeholder="0.00"
                  required
                />
              </div>

              <div className="form-group">
                <label>Suma Sfârșit</label>
                <input
                  type="number"
                  step="0.01"
                  value={formData.suma_sfarsit}
                  onChange={(e) => setFormData({ ...formData, suma_sfarsit: e.target.value })}
                  placeholder="0.00"
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn-primary">
              Salvează Intrare
            </button>
          </form>
        </div>

        <div className="entries-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', flexWrap: 'wrap', gap: '15px' }}>
            <h2>📊 Istoric Intrări</h2>
            <div style={{ display: 'flex', gap: '15px', alignItems: 'center', flexWrap: 'wrap' }}>
              <div className="form-group" style={{ margin: 0, minWidth: '200px' }}>
                <select
                  value={filter}
                  onChange={handleFilterChange}
                  style={{ padding: '10px', borderRadius: '8px', border: '2px solid #e0e0e0', fontSize: '14px' }}
                >
                  <option value="all">Toate înregistrările</option>
                  <option value="current_month">Luna curentă</option>
                  <option value="last_month">Luna trecută</option>
                  <option value="custom">Interval custom</option>
                </select>
              </div>
              
              {filter === 'custom' && (
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  <input
                    type="date"
                    value={customStartDate}
                    onChange={(e) => setCustomStartDate(e.target.value)}
                    style={{ padding: '10px', borderRadius: '8px', border: '2px solid #e0e0e0', fontSize: '14px' }}
                    placeholder="De la"
                  />
                  <span>→</span>
                  <input
                    type="date"
                    value={customEndDate}
                    onChange={(e) => setCustomEndDate(e.target.value)}
                    style={{ padding: '10px', borderRadius: '8px', border: '2px solid #e0e0e0', fontSize: '14px' }}
                    placeholder="Până la"
                  />
                </div>
              )}
              
              <button onClick={handleExport} className="btn btn-success">
                Exportă Excel
              </button>
            </div>
          </div>

          {entries.length === 0 ? (
            <div className="empty-state">
              <h3>Nu există intrări</h3>
              <p>Adaugă prima intrare folosind formularul de mai sus sau schimbă filtrul</p>
            </div>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Suma Început</th>
                    <th>Suma Sfârșit</th>
                    <th>Profit</th>
                    <th>Profit %</th>
                    <th>Acțiuni</th>
                  </tr>
                </thead>
                <tbody>
                  {entries.map((entry) => {
                    const profitPercent = entry.suma_inceput > 0
                      ? ((entry.profit / entry.suma_inceput) * 100).toFixed(2)
                      : 0;
                    
                    const day = entry.day || 1;
                    const dateStr = formatDate(day, entry.month, entry.year);
                    
                    return (
                      <tr key={entry.id || `${entry.year}-${entry.month}-${day}`}>
                        <td>{dateStr}</td>
                        <td>{formatCurrency(entry.suma_inceput)}</td>
                        <td>{formatCurrency(entry.suma_sfarsit)}</td>
                        <td className={entry.profit >= 0 ? 'profit-positive' : 'profit-negative'}>
                          {formatCurrency(entry.profit)}
                        </td>
                        <td className={entry.profit >= 0 ? 'profit-positive' : 'profit-negative'}>
                          {profitPercent}%
                        </td>
                        <td>
                          <div className="actions">
                            <button
                              onClick={() => handleDelete(entry.year, entry.month, day)}
                              className="btn btn-danger btn-small"
                            >
                              Șterge
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

ReactDOM.render(<App />, document.getElementById('root'));
