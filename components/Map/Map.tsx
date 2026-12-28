'use client';
import {
  MapContainer,
  TileLayer,
  FeatureGroup,
  LayersControl,
  Marker,
  Polygon,
  Popup,
  LayerGroup,
  Polyline,
} from 'react-leaflet';
import { EditControl } from 'react-leaflet-draw-next';
import { useEffect, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import 'leaflet-draw/dist/leaflet.draw.css';
import IconCastle from '../../components/leflet/icons/castle.svg';
import IconMine from '../../components/leflet/icons/kirka.svg';
import IconBattle from '../../components/leflet/icons/battle.svg';
import L, { Icon } from 'leaflet';
import { battleData } from '../../public/database/data-battle';
import { polygonsData } from '../../public/database/data-polygons';
import { LocationFinderDummy } from './LocationFinderDummy';
import { castleData } from '@/public/database/data-icon';
import {
  dataImpassablePlaces,
  dataTradeRoutes,
} from '@/public/database/data-line';
import HeroesLayer from './HeroesLayer';
import type { Hero } from './../../types/types';
// УДАЛЕНО: useRef (не используется), unitsData и host_api (не используются)

const markerIconCastle = new Icon({ iconUrl: IconCastle, iconSize: [38, 38] });
const markerIcongMine = new Icon({ iconUrl: IconMine, iconSize: [38, 38] });
const iconBattle = new Icon({ iconUrl: IconBattle, iconSize: [42, 42] });

const markerNumber = polygonsData.map((el) => (
  <Marker
    key={`qqq-${el.id}`}
    position={[el.center.lat, el.center.lng]}
    icon={L.divIcon({ html: `${el.id}`, className: 'text-white text-base' })}
  />
));

const markerBattle = battleData
  .filter((el) => el.battle)
  .map((el) => (
    <Marker
      key={`www-${el.id}`} // УПРОЩЕНО: индекс не нужен, id уникален
      position={[el.center.lat, el.center.lng]}
      icon={iconBattle}
    >
      <Popup>
        <p>{el.name}</p>
        <p>{el.battle_name}</p>
        <p>{el.text1}</p>
        <p>{el.text2}</p>
      </Popup>
    </Marker>
  ));

const tradeRoutes = dataTradeRoutes.map(
  (
    el: { positions: L.LatLngExpression[] | L.LatLngExpression[][] },
    idx: any,
  ) => (
    <Polyline
      key={`route-${idx}`} // ИСПРАВЛЕНО: positions[0] — массив, ключи могли дублироваться
      positions={el.positions}
      color="yellow"
      weight={6}
      dashArray="1, 12"
      dashOffset="0, 5"
    />
  ),
);

const impassablePlaces = dataImpassablePlaces.map(
  (
    el: {
      positions: L.LatLngExpression[] | L.LatLngExpression[][];
      color: string | undefined;
      weight: number | undefined;
    },
    idx: any,
  ) => (
    <Polyline
      key={`impass-${idx}`} // ИСПРАВЛЕНО: та же причина
      positions={el.positions}
      color={el.color}
      weight={el.weight}
    />
  ),
);

const markerIconcastleData = castleData.map((el) => (
  <Marker
    key={`castle-${el.id}`}
    position={[el.lat, el.lng]}
    icon={markerIconCastle}
  >
    <Popup>
      <p>
        id: {el.id}
        <br />
        <br />
        {el.info.name}
        <br />
        <br />
        Владелец: {el.info.owner}
        <br />
        <br />
        Положение: {el.info.position}
        <br />
        <br />
        Описание: {el.info.text}
        <br />
        <br />
        Укрепления: {el.info.fortifications}
      </p>
    </Popup>
  </Marker>
));

const polygonsBorder = polygonsData.map((el) => (
  <Polygon key={el.id} pathOptions={{ color: el.color }} positions={el.latlngs}>
    <Popup>
      <div>
        id: {el.id}
        <br />
        <b>{el.info.name}</b>
        <br />
        Владелец: {el.info.owner}
        <br />
        Религия: {el.info.religion}
        <br />
        <br />
        Шахты: <span className="text-black-600">{el.info.limits.mines}</span>
        <br />
        Лес: <span className="text-black-600">{el.info.limits.forest}</span>
        <br />
        Скот: <span className="text-black-600">{el.info.limits.skins}</span>
        <br />
        Поля: <span className="text-black-600">{el.info.limits.food}</span>
        <br />
        <p>Игрок: {el.user}</p>
      </div>
    </Popup>
  </Polygon>
));

const polygonsBorderWhite = polygonsData.map((el) => (
  <Polygon
    key={`border-white-${el.id}`} // ИСПРАВЛЕНО: ключ дублировал polygonsBorder
    pathOptions={{ color: '#000000', weight: 1 }} // ИСПРАВЛЕНО: weight внутри pathOptions
    positions={el.latlngs}
  />
));

const polygonsBorderReligion = polygonsData.map((el) => {
  let color = '#000000';

  switch (el.info.religion) {
    case 'Семеро':
      color = '#CC0033';
      break;
    case 'Старые боги':
      color = '#FFFFCC';
      break;
    case 'Многобожие':
      color = '#0099FF';
      break;
  }
  return (
    <Polygon
      key={`religion-${el.id}`}
      pathOptions={{ color }}
      positions={el.latlngs}
    >
      <Popup>
        <div>
          id: {el.id}
          <br />
          <b>{el.info.name}</b>
          <br />
          Владелец: {el.info.owner}
          <br />
          <b>Религия: {el.info.religion}</b>
        </div>
      </Popup>
    </Polygon>
  );
});

const Map = ({ heroes }: { heroes: Hero[] }) => {
  const [featureGroup, setFeatureGroup] = useState<L.FeatureGroup | null>(null);
  const [mapLayers, setMapLayers] = useState([] as any);
  // УДАЛЕНО: dataUsers и закомментированный fetch — мёртвый код

  const _onCreate = (e: any) => {
    const { layerType, layer } = e;
    if (layerType === 'polygon') {
      const { _leaflet_id } = layer;
      setMapLayers((layers: any[]) => [
        ...layers,
        { id: _leaflet_id, latlngs: layer.getLatLngs()[0] },
      ]);
    }
  };

  const _onEdited = (e: any) => {
    const layers = e.layers._layers as Record<string, any>;

    Object.values(layers).forEach(({ _leaflet_id, editing }) => {
      setMapLayers((prev: any[]) =>
        prev.map((l) =>
          l.id === _leaflet_id
            ? { ...l, latlngs: { ...editing.latlngs[0] } }
            : l,
        ),
      );
    });
  };

  const _onDeleted = (e: any) => {
    const layers = e.layers._layers as Record<string, any>;

    Object.values(layers).forEach(({ _leaflet_id }) => {
      setMapLayers((prev: any[]) => prev.filter((l) => l.id !== _leaflet_id));
    });
  };

  return (
    <>
      <MapContainer
        id="battle-map"
        key="battle-map"
        className="w-1/2 z-10"
        center={[78, -45]}
        zoom={4}
        scrollWheelZoom={true}
      >
        <FeatureGroup ref={(group) => setFeatureGroup(group)}>
          {featureGroup && (
            <EditControl
              position="topright"
              featureGroup={featureGroup}
              onCreated={_onCreate}
              onEdited={_onEdited}
              onDeleted={_onDeleted}
              draw={{
                rectangle: false,
                polyline: false,
                circle: false,
                circlemarker: false,
                marker: false,
              }}
            />
          )}
        </FeatureGroup>
        <TileLayer
          noWrap={true}
          maxNativeZoom={5}
          maxZoom={6}
          minZoom={3}
          attribution="--"
          url="https://frisko-sposad.github.io/Map_Dorn//map/{z}-{x}-{y}.jpg"
        />
        <LayersControl position="topright" collapsed={false}>
          <LayersControl.Overlay name="Границы Феодов">
            <LayerGroup>{polygonsBorderWhite}</LayerGroup>
          </LayersControl.Overlay>
          <LayersControl.Overlay name="Фракции" checked>
            <LayerGroup>{polygonsBorder}</LayerGroup>
          </LayersControl.Overlay>
          <LayersControl.Overlay name="Религия">
            <LayerGroup>{polygonsBorderReligion}</LayerGroup>
          </LayersControl.Overlay>
          <LayersControl.Overlay name="Проходимость" checked>
            <LayerGroup>{impassablePlaces}</LayerGroup>
          </LayersControl.Overlay>
          <LayersControl.Overlay name="Торговля" checked>
            <LayerGroup>{tradeRoutes}</LayerGroup>
          </LayersControl.Overlay>
          <LayersControl.Overlay name="Цифры" checked>
            <LayerGroup>{markerNumber}</LayerGroup>
          </LayersControl.Overlay>
          <LayersControl.Overlay name="Персонажи" checked>
            <LayerGroup>
              <HeroesLayer heroes={heroes} />
            </LayerGroup>
          </LayersControl.Overlay>
          <LayersControl.Overlay name="Битвы">
            <LayerGroup>{markerBattle}</LayerGroup>
          </LayersControl.Overlay>
        </LayersControl>
        <LocationFinderDummy />
      </MapContainer>

      <div>
        <pre className="text-left">
          {mapLayers.length > 0 ? JSON.stringify(mapLayers, null, 2) : ''}
        </pre>
      </div>
    </>
  );
};

export default Map;
