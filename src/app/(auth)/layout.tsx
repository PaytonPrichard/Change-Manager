export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-full items-center justify-center bg-navy-900 px-4">
      <div className="w-full max-w-md">
        {children}
      </div>
    </div>
  );
}
