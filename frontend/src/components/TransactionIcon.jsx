import './TransactionIcon.css';
import { resolveTransactionIcon } from './transactionIconUtils';

const iconShapes = {
  watch: (
    <>
      <path d="M9 2.5h6l1 4.5H8l1-4.5Z" />
      <rect x="7" y="7" width="10" height="10" rx="2.5" />
      <path d="M8 17h8l-1 4.5H9L8 17Z" />
      <path d="M12 9.5v3l2 1" />
    </>
  ),
  fridge: (
    <>
      <rect x="5.5" y="2.5" width="13" height="19" rx="2" />
      <path d="M5.5 11h13M9 6v2M9 14v3" />
    </>
  ),
  television: (
    <>
      <rect x="3" y="4" width="18" height="13" rx="2" />
      <path d="m8 21 4-4 4 4M12 17v4" />
    </>
  ),
  laptop: (
    <>
      <rect x="5" y="3" width="14" height="12" rx="1.5" />
      <path d="M2.5 19h19l-1.5-4H4l-1.5 4Z" />
    </>
  ),
  phone: (
    <>
      <rect x="7" y="2" width="10" height="20" rx="2" />
      <path d="M10 5h4M11 19h2" />
    </>
  ),
  card: (
    <>
      <rect x="2.5" y="5" width="19" height="14" rx="2" />
      <path d="M2.5 9h19M6 14h5" />
    </>
  ),
  water: <path d="M12 2.5S5.5 10 5.5 14.5a6.5 6.5 0 0 0 13 0C18.5 10 12 2.5 12 2.5Z" />,
  groceries: (
    <>
      <path d="M3 9h18l-2 12H5L3 9Z" />
      <path d="m7 9 2-5m8 5-2-5M8 13v4m4-4v4m4-4v4" />
    </>
  ),
  chart: (
    <>
      <path d="M3 3v18h18" />
      <path d="m6 15 4-4 3 2 6-7" />
      <path d="M15 6h4v4" />
    </>
  ),
  car: (
    <>
      <path d="m4 11 2-5h12l2 5 1 2v5h-2v-2H5v2H3v-5l1-2Z" />
      <path d="M6 11h12M6 14h.01M18 14h.01" />
    </>
  ),
  health: (
    <>
      <path d="M12 21s-8-4.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.5-8 11-8 11Z" />
      <path d="M9 12h6m-3-3v6" />
    </>
  ),
  book: (
    <>
      <path d="M12 6.5C9.5 4.5 6.5 4 3 5v15c3.5-1 6.5-.5 9 1.5m0-15c2.5-2 5.5-2.5 9-1.5v15c-3.5-1-6.5-.5-9 1.5m0-15v15" />
    </>
  ),
  food: (
    <>
      <path d="M6 3v7m-3-7v4a3 3 0 0 0 6 0V3m-3 7v11m9-18v18m0-18a4 4 0 0 1 4 4v4h-4" />
    </>
  ),
  bag: (
    <>
      <path d="M4 8h16l-1 13H5L4 8Z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </>
  ),
  income: (
    <>
      <path d="M3 17 9 11l4 4 8-9" />
      <path d="M15 6h6v6" />
    </>
  ),
  wallet: (
    <>
      <rect x="3" y="5" width="18" height="15" rx="2" />
      <path d="M3 9h18m-5 5h2" />
    </>
  ),
};

const TransactionIcon = ({ title, category, type = 'expense', className = '', style }) => {
  const icon = resolveTransactionIcon(title, category, type);

  return (
    <svg
      className={`transaction-item-icon ${className}`.trim()}
      data-icon={icon}
      style={style}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {iconShapes[icon]}
    </svg>
  );
};

export default TransactionIcon;
