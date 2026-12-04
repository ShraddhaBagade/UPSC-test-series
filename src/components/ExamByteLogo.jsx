export default function ExamByteLogo() {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg
        width="38"
        height="38"
        viewBox="0 0 38 38"
        fill="none"
        aria-hidden="true">
        <rect x="1" y="1" width="36" height="36" rx="11" fill="#FACC15" />
        <path
          d="M10 11.5C13.7 10.3 17.2 11 19 13.1C20.8 11 24.3 10.3 28 11.5V26.2C24.3 25 20.8 25.7 19 27.8C17.2 25.7 13.7 25 10 26.2V11.5Z"
          fill="#FFFDF5"
          stroke="#713F12"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <path
          d="M19 13.1V27.8"
          stroke="#713F12"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M13.4 17.5L16 20.1L20.6 15.5"
          stroke="#713F12"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <span className="text-xl font-extrabold tracking-tight text-yellow-600 dark:text-yellow-400">
        ExamByte
      </span>
    </span>
  );
}