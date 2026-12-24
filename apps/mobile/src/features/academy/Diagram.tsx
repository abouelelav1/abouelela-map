import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, G, Marker, Path, Rect, Text as SvgText } from 'react-native-svg';

import type { DiagramId } from '@/domain/academy/lessons';

import { BUSHES, MapBoard } from './MapBoard';
import { ac, acFont } from './theme';

const INK = ac.ink;
const GOLD = ac.gold;
const BLUE = ac.blueLight;
const RED = ac.red;

function Board({ w, h, label, children }: { w: number; h: number; label: string; children: ReactNode }) {
  return (
    <View accessible accessibilityLabel={label} style={{ width: '100%', aspectRatio: w / h }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`}>
        {children}
      </Svg>
    </View>
  );
}

function Badge({ x, y, children, w = 26 }: { x: number; y: number; children: string; w?: number }) {
  return (
    <G>
      <Rect x={x - w / 2} y={y - 13} width={w} height={26} rx={6} fill={GOLD} stroke={INK} strokeWidth={2.5} />
      <SvgText x={x} y={y + 5.5} textAnchor="middle" fontSize={16} fill={INK} fontFamily={acFont.bold}>
        {children}
      </SvgText>
    </G>
  );
}

function Arrow({ d, id }: { d: string; id: string }) {
  return (
    <>
      <Defs>
        <Marker id={id} viewBox="0 0 10 10" refX={6} refY={5} markerWidth={4} markerHeight={4} orient="auto">
          <Path d="M0 0L10 5L0 10Z" fill={GOLD} />
        </Marker>
      </Defs>
      <Path d={d} fill="none" stroke={INK} strokeWidth={11} strokeLinecap="round" />
      <Path d={d} fill="none" stroke={GOLD} strokeWidth={6} strokeLinecap="round" markerEnd={`url(#${id})`} />
    </>
  );
}

const Dot = ({ x, y, c, r = 9 }: { x: number; y: number; c: string; r?: number }) => (
  <Circle cx={x} cy={y} r={r} fill={c} stroke={INK} strokeWidth={2.5} />
);

function Text({ x, y, children, size = 15, fill = INK }: { x: number; y: number; children: string; size?: number; fill?: string }) {
  return (
    <SvgText x={x} y={y} textAnchor="middle" fontSize={size} fill={fill} fontFamily={acFont.bold}>
      {children}
    </SvgText>
  );
}

function LastHit() {
  const bars = [
    { y: 34, hp: 0.86, note: "بدري. سيبه.", ok: false },
    { y: 92, hp: 0.5, note: "لسه بدري.", ok: false },
    { y: 150, hp: 0.2, note: "دلوقتي اضرب!", ok: true },
  ];
  return (
    <Board w={400} h={200} label="شريط دم الجندي في 3 لحظات، والضربة في الأخيرة">
      <Rect width={400} height={200} rx={14} fill={ac.forest} />
      {bars.map((b) => (
        <G key={b.y}>
          <Rect x={26} y={b.y} width={210} height={22} rx={5} fill={INK} />
          <Rect x={29} y={b.y + 3} width={204 * b.hp} height={16} rx={3} fill={b.ok ? GOLD : RED} />
          <Path d={`M78 ${b.y - 6}v34`} stroke={ac.surface} strokeWidth={3} />
          <Text x={312} y={b.y + 17} fill={b.ok ? GOLD : ac.mint} size={17}>{b.note}</Text>
        </G>
      ))}
      <Text x={78} y={194} size={12} fill={ac.mint}>قوة ضربتك</Text>
    </Board>
  );
}

function Waves() {
  const rows = [
    { y: 44, name: "تثبيت", at: 118, blue: 3, red: 4 },
    { y: 114, name: "زق بطيء", at: 214, blue: 6, red: 3 },
    { y: 184, name: "زق سريع", at: 286, blue: 4, red: 0 },
  ];
  return (
    <Board w={440} h={226} label="مكان تقابل الجنود في التثبيت والزق البطيء والزق السريع">
      <Rect width={440} height={226} rx={14} fill={ac.forest} />
      {rows.map((r) => (
        <G key={r.y}>
          <Rect x={50} y={r.y - 12} width={286} height={24} fill="#dcebd2" stroke={INK} strokeWidth={2.5} />
          <Path d={`M26 ${r.y + 16}v-24l12-12l12 12v24z`} fill={BLUE} stroke={INK} strokeWidth={2.5} />
          <Path d={`M330 ${r.y + 16}v-24l12-12l12 12v24z`} fill={RED} stroke={INK} strokeWidth={2.5} />
          {Array.from({ length: r.blue }, (_, i) => (
            <Dot key={`b${i}`} x={r.at - 9 - i * 13} y={r.y + (i % 2 ? 4 : -4)} c={BLUE} r={6} />
          ))}
          {Array.from({ length: r.red }, (_, i) => (
            <Dot key={`r${i}`} x={r.at + 9 + i * 13} y={r.y + (i % 2 ? 4 : -4)} c={RED} r={6} />
          ))}
          <Text x={398} y={r.y + 5} fill={ac.surface}>{r.name}</Text>
        </G>
      ))}
    </Board>
  );
}

function Teamfight() {
  const people = [
    { x: 236, y: 110, n: "تانك" },
    { x: 206, y: 176, n: "فايتر" },
    { x: 122, y: 84, n: "ساحر" },
    { x: 74, y: 156, n: "رامي" },
    { x: 236, y: 36, n: "قاتل" },
  ];
  return (
    <Board w={400} h={230} label="مكان كل دور في القتال الجماعي">
      <Rect width={400} height={230} rx={14} fill={ac.moss} />
      <Arrow id="tf" d="M252 34Q320 22 340 66" />
      {people.map((p) => (
        <G key={p.n}>
          <Dot x={p.x} y={p.y} c={BLUE} r={14} />
          <Text x={p.x} y={p.y + 32} fill={ac.surface}>{p.n}</Text>
        </G>
      ))}
      {([[292, 118], [300, 172], [350, 98], [364, 150]] as [number, number][]).map(([x, y]) => (
        <Dot key={y} x={x} y={y} c={RED} r={14} />
      ))}
    </Board>
  );
}

export function Diagram({ id }: { id: DiagramId }) {
  switch (id) {
    case "last-hit":
      return <LastHit />;
    case "waves":
      return <Waves />;
    case "teamfight":
      return <Teamfight />;
    case "win-path":
      return (
        <MapBoard active="mid" label="ترتيب الأبراج على لاين الميد لحد قاعدة الخصم">
          <Badge x={238} y={162}>1</Badge>
          <Badge x={270} y={130}>2</Badge>
          <Badge x={300} y={100}>3</Badge>
        </MapBoard>
      );
    case "lanes":
      return (
        <MapBoard label="أسماء أماكن الخريطة">
          <Badge x={142} y={52} w={78}>فوقاني</Badge>
          <Badge x={200} y={200} w={50}>ميد</Badge>
          <Badge x={258} y={348} w={78}>تحتاني</Badge>
          <Badge x={100} y={214} w={68}>جانجل</Badge>
          <Badge x={300} y={186} w={68}>جانجل</Badge>
          <Badge x={300} y={302} w={48}>نهر</Badge>
        </MapBoard>
      );
    case "vision":
      return (
        <MapBoard label="أماكن الرؤية المهمة حوالين النهر">
          {BUSHES.map(([x, y]) => (
            <Circle key={x} cx={x} cy={y} r={21} fill={GOLD} fillOpacity={0.35} stroke={GOLD} strokeWidth={4} />
          ))}
        </MapBoard>
      );
    case "objectives":
      return (
        <MapBoard active="monsters" label="مكان الوحشين الكبار على النهر">
          <Badge x={176} y={92} w={54}>وحش</Badge>
          <Badge x={224} y={308} w={54}>وحش</Badge>
        </MapBoard>
      );
    case "rotation":
      return (
        <MapBoard label="حركة الميد والجانجلر ناحية اللاين التحتاني">
          <Arrow id="rot1" d="M186 214Q236 236 262 262T320 324" />
          <Arrow id="rot2" d="M196 292Q252 300 306 336" />
          <Dot x={182} y={210} c={BLUE} r={11} />
          <Dot x={190} y={292} c={BLUE} r={11} />
          <Dot x={318} y={348} c={BLUE} r={11} />
          <Dot x={348} y={316} c={RED} r={11} />
          <Dot x={348} y={288} c={RED} r={11} />
        </MapBoard>
      );
    case "siege":
      return (
        <MapBoard label="ضغط من اللاين التحتاني والميد في نفس الوقت">
          <Arrow id="siege1" d="M348 250V158" />
          <Arrow id="siege2" d="M206 194L256 144" />
          {[0, 1, 2, 3, 4].map((i) => (
            <Dot key={i} x={341 + (i % 2) * 14} y={262 + i * 12} c={BLUE} r={6} />
          ))}
          {([[186, 200], [206, 216], [178, 224], [198, 236]] as [number, number][]).map(([x, y]) => (
            <Dot key={y} x={x} y={y} c={BLUE} r={9} />
          ))}
          <Dot x={348} y={132} c={RED} r={10} />
        </MapBoard>
      );
  }
}
