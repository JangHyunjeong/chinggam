export default function ConfigErrorPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-bold">Login is temporarily unavailable</h1>
      <p>Supabase is not configured for this deployment. Please try again later.</p>
      <p>Please contact the site administrator if the problem continues.</p>
    </main>
  )
}
