import { useMemo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import seoulGeoJson from '../data/seoul_districts.json';

interface GeoFeature {
  type: 'Feature';
  properties: {
    code: string;
    name: string;
    name_eng: string;
    base_year: string;
  };
  geometry: {
    type: 'Polygon';
    coordinates: number[][][];
  };
}

interface ProjectedDistrict {
  code: string;
  name: string;
  pathData: string;
  labelX: number;
  labelY: number;
}

interface SeoulDistrictMapProps {
  selectedDistrict: string | null;
  onSelectDistrict: (districtName: string) => void;
}

const SVG_WIDTH = 720;
const SVG_HEIGHT = 600;
const PADDING = 24;

// Subtle label offset tweaks (in SVG units) only where adjacent central polygons
// benefit from cleaner visual centering of short Korean district names.
const LABEL_OFFSETS: Record<string, { dx?: number; dy?: number }> = {
  종로구: { dx: -2, dy: 6 },
  중구: { dx: 0, dy: 2 },
  용산구: { dx: 0, dy: 2 },
  성동구: { dx: 2, dy: 2 },
  동대문구: { dx: 2, dy: 2 },
  강북구: { dx: -4, dy: 4 },
  성북구: { dx: 0, dy: 6 },
  양천구: { dx: -2, dy: 4 },
  영등포구: { dx: 2, dy: 0 },
  서초구: { dx: -6, dy: -4 },
  강남구: { dx: 4, dy: 4 },
  강서구: { dx: -4, dy: 4 },
};

function computePolygonCentroid(points: Array<[number, number]>): [number, number] {
  let areaSum = 0;
  let cxSum = 0;
  let cySum = 0;

  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const cross = x0 * y1 - x1 * y0;
    areaSum += cross;
    cxSum += (x0 + x1) * cross;
    cySum += (y0 + y1) * cross;
  }

  const area = areaSum * 0.5;
  if (Math.abs(area) < 1e-6) {
    const avgX = points.reduce((acc, p) => acc + p[0], 0) / points.length;
    const avgY = points.reduce((acc, p) => acc + p[1], 0) / points.length;
    return [avgX, avgY];
  }

  return [cxSum / (6 * area), cySum / (6 * area)];
}

export function SeoulDistrictMap({
  selectedDistrict,
  onSelectDistrict,
}: SeoulDistrictMapProps) {
  const [hoveredDistrict, setHoveredDistrict] = useState<string | null>(null);

  const districts = useMemo<ProjectedDistrict[]>(() => {
    const features = (seoulGeoJson as { features: GeoFeature[] }).features;

    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;

    for (const feature of features) {
      for (const ring of feature.geometry.coordinates) {
        for (const [lon, lat] of ring) {
          if (lon < minLon) minLon = lon;
          if (lon > maxLon) maxLon = lon;
          if (lat < minLat) minLat = lat;
          if (lat > maxLat) maxLat = lat;
        }
      }
    }

    const centerLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
    const cosLat = Math.cos(centerLatRad);
    const geoWidth = (maxLon - minLon) * cosLat;
    const geoHeight = maxLat - minLat;

    const innerWidth = SVG_WIDTH - PADDING * 2;
    const innerHeight = SVG_HEIGHT - PADDING * 2;
    const scale = Math.min(innerWidth / geoWidth, innerHeight / geoHeight);

    const renderedWidth = geoWidth * scale;
    const renderedHeight = geoHeight * scale;
    const offsetX = (SVG_WIDTH - renderedWidth) / 2;
    const offsetY = (SVG_HEIGHT - renderedHeight) / 2;

    const project = (lon: number, lat: number): [number, number] => {
      const x = offsetX + (lon - minLon) * cosLat * scale;
      const y = offsetY + (maxLat - lat) * scale;
      return [x, y];
    };

    return features.map((feature) => {
      const ring = feature.geometry.coordinates[0];
      const projectedPoints = ring.map(([lon, lat]) => project(lon, lat));

      const pathData =
        projectedPoints
          .map(([x, y], index) => `${index === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
          .join(' ') + ' Z';

      const [cx, cy] = computePolygonCentroid(projectedPoints);
      const name = feature.properties.name;
      const offset = LABEL_OFFSETS[name];

      return {
        code: feature.properties.code,
        name,
        pathData,
        labelX: cx + (offset?.dx ?? 0),
        labelY: cy + (offset?.dy ?? 0),
      };
    });
  }, []);

  function handleKeyDown(event: KeyboardEvent<SVGGElement>, name: string) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelectDistrict(name);
    }
  }

  return (
    <div className="flex h-full w-full items-center justify-center rounded-[24px] bg-[#F7F7F2] p-3 md:p-5">
      <svg
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        className="block max-h-full w-full select-none"
        role="img"
        aria-label="서울특별시 25개 자치구 지도"
      >
        {districts.map((district) => {
          const isSelected = selectedDistrict === district.name;
          const isHovered = hoveredDistrict === district.name;

          let fillColor = '#DCE7DF';
          let labelColor = '#26332F';

          if (isSelected) {
            fillColor = '#173F35';
            labelColor = '#F7F7F2';
          } else if (isHovered) {
            fillColor = '#B49A68';
            labelColor = '#26332F';
          }

          return (
            <g
              key={district.code}
              role="button"
              tabIndex={0}
              aria-label={`${district.name} 정비사업 조회`}
              aria-pressed={isSelected}
              onClick={() => onSelectDistrict(district.name)}
              onKeyDown={(e) => handleKeyDown(e, district.name)}
              onMouseEnter={() => setHoveredDistrict(district.name)}
              onMouseLeave={() =>
                setHoveredDistrict((prev) => (prev === district.name ? null : prev))
              }
              className="cursor-pointer outline-none focus-visible:opacity-90"
            >
              <path
                d={district.pathData}
                fill={fillColor}
                stroke="#F7F7F2"
                strokeWidth={2}
                strokeLinejoin="round"
                className="transition-colors duration-150"
              />
              <text
                x={district.labelX}
                y={district.labelY}
                textAnchor="middle"
                dominantBaseline="central"
                fill={labelColor}
                className="pointer-events-none text-[12px] font-semibold tracking-[-0.02em] transition-colors duration-150"
              >
                {district.name}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
