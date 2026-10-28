export const dynamic = 'force-dynamic';

export default function NotFound() {
  return (
    <div style={{ padding: '24px', fontFamily: 'monospace', background: '#0a0a0a', color: '#ff4444' }}>
      <h1>404 - Not Found</h1>
      <p>The requested endpoint does not exist on Nasven Backend Gateway.</p>
    </div>
  );
}

