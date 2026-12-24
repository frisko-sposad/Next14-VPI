// app/map/page.tsx
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import MapWrapper from '@/components/Map/MapWrapper';

export const dynamic = 'force-dynamic';

export default async function MapPage() {
  const supabase = await createSupabaseServerClient();

  const { data: authData } = await supabase.auth.getUser();
  const user = authData?.user;
  if (!user) redirect('/login');

  const { data: me } = await supabase
    .from('players')
    .select('role, house_id')
    .eq('id', user.id)
    .single();

  const isAdmin = me?.role === 'admin';

  // 2. Запрос героев
  let query = supabase.from('heroes').select(
    `
    id,
    hero_name,
    houses ( house, color ),
    hero_location (
      note,
      feod:feod_id ( feod_name, center_lat, center_lng )
    )
  `,
  );

  // 3. Обычный игрок видит только своих героев, админ — всех
  if (!isAdmin) {
    query = query.eq('house_id', me?.house_id ?? -1);
  }

  const { data: heroes, error } = await query;

  if (error) {
    console.error('[map] heroes query error:', error.message);
  }

  return (
    <>
      <MapWrapper heroes={heroes ?? []} />
    </>
  );
}
