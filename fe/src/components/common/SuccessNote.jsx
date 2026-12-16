export default function SuccessNote({ children }) {
  return (
    <p role="status" className="mt-4 rounded-md border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-semibold text-brand-800">
      {children}
    </p>
  );
}
