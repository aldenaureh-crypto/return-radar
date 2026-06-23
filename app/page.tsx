import { redirect } from 'next/navigation';

// Root redirect: Shopify opens /api/auth/install?shop=... on install
// Direct visits go to the install instructions
export default function Home({ searchParams }: { searchParams: { shop?: string } }) {
  if (searchParams.shop) {
    redirect(`/api/auth/install?shop=${searchParams.shop}`);
  }
  return (
    <div style={{ fontFamily: 'sans-serif', padding: 48, maxWidth: 600 }}>
      <h1 style={{ fontSize: 24, fontWeight: 700 }}>ReturnRadar</h1>
      <p>Install this app from the Shopify App Store, or visit your Shopify admin and open the ReturnRadar app.</p>
    </div>
  );
}
