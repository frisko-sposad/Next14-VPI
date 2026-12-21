import {
  FeatureGroup,
  LayersControl,
  MapContainer,
  Marker,
  Polygon,
  Popup,
  TileLayer,
  LayerGroup,
  Polyline,
} from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet-draw/dist/leaflet.draw.css';
import IconCastle from '../../components/leflet/icons/castle.svg';
import IconMine from '../../components/leflet/icons/kirka.svg';
import IconBattle from '../../components/leflet/icons/battle.svg';
import L, { Icon } from 'leaflet';
import { EditControl } from 'react-leaflet-draw';
import { useEffect, useState } from 'react';
import { battleData } from '../../public/database/data-battle';
import { polygonsData } from '../../public/database/data-polygons';
import { LocationFinderDummy } from './LocationFinderDummy';
import { castleData } from '@/public/database/data-icon';
import { unitsData } from '@/public/database/units-data';
import host_api from '@/app/host_api';
import {
  dataImpassablePlaces,
  dataTradeRoutes,
} from '@/public/database/data-line';

const markerIconCastle = new Icon({
  iconUrl: IconCastle,
  iconSize: [38, 38], // set the size of the icon
});
const markerIcongMine = new Icon({
  iconUrl: IconMine,
  iconSize: [38, 38], // set the size of the icon
});
const iconBattle = new Icon({
  iconUrl: IconBattle,
  iconSize: [42, 42], // set the size of the icon
});

const markerNumber = polygonsData.map((el) => {
  return (
    <>
      <Marker
        key={`qqq+${el.id}`}
        position={[el.center.lat, el.center.lng]}
        icon={L.divIcon({
          html: `${el.id}`,
          className: 'text-white text-base',
        })}
      ></Marker>
    </>
  );
});

const markerBattle = battleData.map((el) => {
  if (el.battle)
    return (
      <>
        <Marker
          key={`www+${el.id}`}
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
      </>
    );
});

const tradeRoutes = dataTradeRoutes.map(
  (el: { positions: L.LatLngExpression[] | L.LatLngExpression[][] }) => {
    return (
      <>
        <Polyline
          positions={el.positions}
          color={'yellow'}
          weight={Number('6')}
          dashArray={'1, 12'} // Длина штрихов и пробелов
          dashOffset={'0, 5'}
        />
      </>
    );
  },
);

const impassablePlaces = dataImpassablePlaces.map(
  (el: {
    positions: L.LatLngExpression[] | L.LatLngExpression[][];
    color: string | undefined;
    weight: any;
  }) => {
    return (
      <>
        <Polyline
          positions={el.positions}
          color={el.color}
          weight={Number(el.weight)}
        />
      </>
    );
  },
);

const markerIconcastleData = castleData.map((el) => {
  return (
    <>
      <Marker key={el.id} position={[el.lat, el.lng]} icon={markerIconCastle}>
        <Popup>
          {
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
          }
        </Popup>
      </Marker>
    </>
  );
});

const polygonsBorder = polygonsData.map((el) => {
  return (
    <Polygon
      key={el.id}
      pathOptions={{ color: el.color }}
      positions={el.latlngs}
    >
      <Popup>
        <p>
          <p>
            id: {el.id}
            <br />
            <b>{el.info.name}</b>
            <br />
            Владелец: {el.info.owner}
            <br />
            {/* Сюзерен: {el.info.overlord}
            <br /> */}
            Религия: {el.info.religion}
            <br />
            <br />
            Шахты:
            {/* <span className="text-orange-600">{el.info.slave.mines}</span>
            &nbsp;|&nbsp;
            <span className="text-sky-500">{el.info.peasent.mines}</span>
            &nbsp;|&nbsp; */}
            <span className="text-black-600">{el.info.limits.mines}</span>
            {/* &nbsp;&nbsp;Добыча:
            {el.info.slave.mines * 2 + el.info.peasent.mines} железа */}
            <br />
            Лес:
            {/* <span className="text-orange-600">{el.info.slave.forest}</span>
            &nbsp;|&nbsp;
            <span className="text-sky-500">{el.info.peasent.forest}</span>
            &nbsp;|&nbsp; */}
            <span className="text-black-600">{el.info.limits.forest}</span>
            {/* &nbsp;&nbsp;Добыча:
            {el.info.slave.forest * 2 + el.info.peasent.forest} леса */}
            <br />
            Скот:
            {/* <span className="text-orange-600">{el.info.slave.skins}</span>
            &nbsp;|&nbsp;
            <span className="text-sky-500">{el.info.peasent.skins}</span>
            &nbsp;|&nbsp; */}
            <span className="text-black-600">{el.info.limits.skins}</span>
            {/* &nbsp;&nbsp;Добыча:
            {el.info.slave.skins * 2 + el.info.peasent.skins}
            &nbsp;шкур и {el.info.slave.skins * 2 + el.info.peasent.skins}
            &nbsp;еды */}
            <br />
            Поля:
            {/* <span className="text-orange-600">{el.info.slave.food}</span>
            &nbsp;|&nbsp;
            <span className="text-sky-500">{el.info.peasent.food}</span>
            &nbsp;|&nbsp; */}
            <span className="text-black-600">{el.info.limits.food}</span>
            {/* &nbsp;&nbsp;Добыча:
            {el.info.slave.food * 3 + el.info.peasent.food * 2} еды */}
            <br />
            <p>Игрок: {el.user}</p>
          </p>
        </p>
      </Popup>
    </Polygon>
  );
});

const polygonsBorderWhite = polygonsData.map((el) => {
  return (
    <Polygon
      key={el.id}
      pathOptions={{ color: '#000000' }}
      positions={el.latlngs}
      weight={1}
    ></Polygon>
  );
});

const polygonsBorderReligion = polygonsData.map((el) => {
  let color = `black`;

  switch (el.info.religion) {
    case 'Семеро':
      color = `#CC0033`;
      break;
    case 'Старые боги':
      color = `#FFFFCC`;
      break;
    case 'Многобожие':
      color = `#0099FF`;
      break;

    default:
      color = `#000000`;
      break;
  }
  return (
    <Polygon key={el.id} pathOptions={{ color: color }} positions={el.latlngs}>
      <Popup>
        <p>
          <p>
            id: {el.id}
            <br />
            <b>{el.info.name}</b>
            <br />
            Владелец: {el.info.owner}
            <br />
            <b>Религия: {el.info.religion}</b>
          </p>
        </p>
      </Popup>
    </Polygon>
  );
});

const Map = (params: any) => {
  const [dataUsers, setDataUsers] = useState([] as any);

  // useEffect(() => {
  //   const fetchData = async () => {
  //     const response = await fetch(`${host_api}/users`, {
  //       method: 'GET',
  //       headers: {
  //         accept: 'application/json',
  //       },
  //     });

  //     const data = await response.json();
  //     data && setDataUsers(data);
  //   };
  //   fetchData();
  // }, []);

  const [mapLayers, setMapLayers] = useState([] as any);

  const _onCreate = (e: any) => {
    const { layerType, layer } = e;
    if (layerType == 'polygon') {
      const { _leaflet_id } = layer;
      setMapLayers((layers: any) => [
        ...layers,
        { id: _leaflet_id, latlngs: layer.getLatLngs()[0] },
      ]);
    }
  };

  const _onEdited = (e: any) => {
    const layers: ({
      _leaflet_id,
      editing,
    }: {
      _leaflet_id: any;
      editing: any;
    }) => void = e.layers._layers;

    Object.values(layers).map(({ _leaflet_id, editing }) => {
      setMapLayers((layers: any) =>
        layers.map((l: any) =>
          l.id == _leaflet_id
            ? { ...l, latlngs: { ...editing.latlngs[0] } }
            : l,
        ),
      );
    });
  };

  const _onDeleted = (e: any) => {
    const layers: ({ _leaflet_id }: { _leaflet_id: any }) => void =
      e.layers._layers;
    Object.values(layers).map(({ _leaflet_id }) => {
      setMapLayers((layers: any[]) =>
        layers.filter((l: { id: any }) => l.id != _leaflet_id),
      );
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
        <FeatureGroup>
          <EditControl
            position="topright"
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
        </FeatureGroup>
        <TileLayer
          noWrap={true}
          maxZoom={5}
          minZoom={3}
          attribution="--"
          // url="https://map-dorn.netlify.app//map/{z}-{x}-{y}.jpg"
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
          <LayersControl.Overlay name="Битвы">
            <LayerGroup>{markerBattle}</LayerGroup>
            {/* <LayerGroup> */}
            {/* <Marker
                key={'12323424'}
                position={[74.24, -85.58]}
                icon={L.divIcon({
                  html: '1943',
                  className: 'text-white text-base',
                })}
              ></Marker>

              {/* <Marker
                position={[82.23058418566629, -51.3984375]}
                icon={markerIconCastle}
              >
                <Popup>
                  Пиздец работает!!! <br /> Это земли Лорда Жупела!
                </Popup>
              </Marker>
              <Marker
                position={[82.72064678437275, -134.82421875000003]}
                icon={markerIcongMine}
              >
                <Popup>
                  Пиздец работает!!! <br /> Это земли Лорда Жупела1!
                  {dataUsers && dataUsers[0] && dataUsers[0].login}
                  {params.id}
                </Popup>
              </Marker> */}
            {/* </LayerGroup> */}
          </LayersControl.Overlay>
          {/* <LayersControl.Overlay name="Метки" checked>
            <LayerGroup>
              {markerIconcastleData}

              <Marker
                position={[82.23058418566629, -51.3984375]}
                icon={markerIconCastle}
              >
                <Popup>
                  Пиздец работает!!! <br /> Это земли Лорда Жупела!
                </Popup>
              </Marker>
              <Marker
                position={[82.72064678437275, -134.82421875000003]}
                icon={markerIcongMine}
              >
                <Popup>
                  Пиздец работает!!! <br /> Это земли Лорда Жупела1!
                  {dataUsers && dataUsers[0] && dataUsers[0].login}
                  {params.id}
                </Popup>
              </Marker>
            </LayerGroup>
          </LayersControl.Overlay> */}
        </LayersControl>
        <LocationFinderDummy />
      </MapContainer>

      <div>
        <pre className="text-left">
          {JSON.stringify(mapLayers) != '[]'
            ? JSON.stringify(mapLayers, null, 2)
            : ''}
        </pre>
      </div>
    </>
  );
};

export default Map;
