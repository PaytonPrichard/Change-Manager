interface CardProps {
  children: React.ReactNode;
  className?: string;
}

export function Card({ children, className = "" }: CardProps) {
  return (
    <div className={`rounded border border-navy-700 bg-navy-800 p-6 ${className}`}>
      {children}
    </div>
  );
}
