// app/admin/hero_locations/page.tsx
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import LocationsTable from './LocationsTable';

type HeroFeod = { feod_name: string };
type HeroLocationItem = {
  hero_id: number;
  feod_id: number | null;
  feod: HeroFeod[] | HeroFeod | null;
};
type House = { house: string };
type Hero = {
  id: number;
  hero_name: string;
  house_id: number | null;
  houses: House | House[] | null; // <-- алиас embed остаётся houses, но внутри house
  hero_location: HeroLocationItem | HeroLocationItem[] | null;
};
type Feod = { id: number; feod_name: string };

export const dynamic = 'force-dynamic';

export default async function AdminHeroLocationsPage() {
  const supabase = await createSupabaseServerClient();

  const { data: authData } = await supabase.auth.getUser();
  const user = authData?.user;

  if (!user) redirect('/login');

  const { data: player } = await supabase
    .from('players')
    .select('role')
    .eq('id', user.id)
    .single();

  if (!player || player.role !== 'admin') redirect('/heroes');

  const { data: heroes, error: heroesError } = await supabase
    .from('heroes')
    .select(
      `
      id,
      hero_name,
      house_id,
      houses ( house ),
      hero_location (
        hero_id,
        feod_id,
        feod:feod_id ( feod_name )
      )
    `,
    )
    .order('hero_name');

  if (heroesError) {
    console.error('Ошибка запроса героев:', heroesError.message);
    throw new Error(heroesError.message); // чтобы сразу видеть ошибку в терминале dev
  }

  const { data: feods, error: feodsError } = await supabase
    .from('feods')
    .select('id, feod_name')
    .order('feod_name');

  if (feodsError) {
    console.error('Ошибка запроса феодов:', feodsError.message);
    throw new Error(feodsError.message);
  }

  return (
    <>
      <main className="p-6 max-w-4xl mx-auto">
        <h1 className="text-2xl font-bold mb-2">Размещение персонажей</h1>
        <LocationsTable
          heroes={(heroes ?? []) as Hero[]}
          feods={(feods ?? []) as Feod[]}
        />
      </main>
    </>
  );
}
