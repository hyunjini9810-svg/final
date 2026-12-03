interface ExerciseIllustrationProps {
  illustrationId: string;
  title: string;
  className?: string;
}

/**
 * 초등 체육 교과서 스타일 스틱 피겨(막대 인간) 동작 일러스트 SVG 컴포넌트
 * - 저작권 없는 순수 벡터 일러스트로 각 운동의 핵심 팔·다리·몸통 자세를 보여줍니다.
 */
export default function ExerciseIllustration({
  illustrationId,
  title,
  className = 'w-full h-44',
}: ExerciseIllustrationProps) {
  const renderPose = () => {
    switch (illustrationId) {
      case 'jumping-jacks':
        return (
          <g>
            {/* 팔 벌려 뛰기: 팔 위로 V자, 다리 넓게 벌림 + 점프 화살표 */}
            <circle cx="100" cy="40" r="12" fill="#fde047" stroke="#065f46" strokeWidth="3.5" />
            <line x1="100" y1="52" x2="100" y2="96" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            <polyline points="62,28 100,62 138,28" fill="none" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            <polyline points="70,136 100,96 130,136" fill="none" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M52 52 Q46 38 56 26" fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeDasharray="3 3" />
            <path d="M148 52 Q154 38 144 26" fill="none" stroke="#f59e0b" strokeWidth="2.5" strokeDasharray="3 3" />
          </g>
        );
      case 'high-knees':
        return (
          <g>
            {/* 제자리 무릎 올려 달리기 */}
            <circle cx="102" cy="38" r="12" fill="#fde047" stroke="#065f46" strokeWidth="3.5" />
            <line x1="100" y1="50" x2="96" y2="94" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            {/* 팔 흔들기 */}
            <polyline points="72,68 98,60 124,78" fill="none" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            {/* 한쪽 무릎 높이 올림 + 지지 다리 */}
            <polyline points="96,94 128,84 126,118" fill="none" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            <line x1="96" y1="94" x2="88" y2="140" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M138 96 L138 72" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
            <polygon points="138,66 133,75 143,75" fill="#f59e0b" />
          </g>
        );
      case 'jump-rope':
        return (
          <g>
            {/* 양발 모아 뛰기(줄넘기) */}
            <circle cx="100" cy="40" r="12" fill="#fde047" stroke="#065f46" strokeWidth="3.5" />
            <line x1="100" y1="52" x2="100" y2="94" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            <polyline points="72,78 100,62 128,78" fill="none" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="94" y1="94" x2="92" y2="130" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="106" y1="94" x2="108" y2="130" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            {/* 줄넘기 줄 */}
            <path d="M72 78 Q42 142 100 146 Q158 142 128 78" fill="none" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        );
      case 'side-box-step':
        return (
          <g>
            {/* 박스(계단) 옆으로 번갈아 오르내리기 */}
            <rect x="108" y="114" width="54" height="28" rx="4" fill="#fcd34d" stroke="#b45309" strokeWidth="2.5" />
            <circle cx="96" cy="40" r="12" fill="#fde047" stroke="#065f46" strokeWidth="3.5" />
            <line x1="96" y1="52" x2="98" y2="92" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            <polyline points="74,74 96,62 120,70" fill="none" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="98" y1="92" x2="80" y2="140" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            <polyline points="98,92 118,98 124,114" fill="none" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M110 38 L138 38" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
            <polygon points="144,38 135,33 135,43" fill="#f59e0b" />
          </g>
        );
      case 'knee-pushup':
        return (
          <g>
            {/* 무릎 대고 팔굽혀펴기 */}
            <circle cx="144" cy="78" r="11" fill="#fde047" stroke="#065f46" strokeWidth="3.5" />
            {/* 어깨 -> 엉덩이 -> 무릎(바닥 닿음) */}
            <line x1="133" y1="88" x2="72" y2="112" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            {/* 굽힌 팔 */}
            <polyline points="130,90 144,114 134,138" fill="none" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            {/* 무릎 닿고 발 뒤로 */}
            <polyline points="72,112 66,138 42,126" fill="none" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      case 'plank':
        return (
          <g>
            {/* 엎드려 팔 대고 버티기(플랭크) */}
            <circle cx="154" cy="92" r="11" fill="#fde047" stroke="#065f46" strokeWidth="3.5" />
            {/* 일직선 몸통과 다리 */}
            <line x1="142" y1="100" x2="42" y2="136" stroke="#065f46" strokeWidth="5" strokeLinecap="round" />
            {/* 팔꿈치 바닥 지지 */}
            <polyline points="136,102 136,136 156,136" fill="none" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      case 'sit-stand':
        return (
          <g>
            {/* 앉아 엎드렸다가 일어서기 (단계 비교 2포즈) */}
            <circle cx="62" cy="72" r="10" fill="#fde047" stroke="#065f46" strokeWidth="3" />
            <polyline points="62,82 54,114 68,140" fill="none" stroke="#065f46" strokeWidth="4" strokeLinecap="round" />
            <line x1="60" y1="92" x2="82" y2="136" stroke="#059669" strokeWidth="4" strokeLinecap="round" />
            {/* 오른쪽 선 자세 */}
            <path d="M88 86 L108 86" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
            <polygon points="114,86 105,81 105,91" fill="#f59e0b" />
            <circle cx="140" cy="40" r="11" fill="#fde047" stroke="#065f46" strokeWidth="3" />
            <line x1="140" y1="51" x2="140" y2="96" stroke="#065f46" strokeWidth="4" strokeLinecap="round" />
            <polyline points="122,74 140,60 158,74" fill="none" stroke="#059669" strokeWidth="4" strokeLinecap="round" />
            <polyline points="132,140 140,96 148,140" fill="none" stroke="#065f46" strokeWidth="4" strokeLinecap="round" />
          </g>
        );
      case 'leg-raise':
        return (
          <g>
            {/* 의자에 앉아 다리 뻗어 들어 올리기 */}
            <polyline points="56,74 56,112 96,112 96,142" fill="none" stroke="#b45309" strokeWidth="4" strokeLinecap="round" />
            <line x1="58" y1="112" x2="58" y2="142" stroke="#b45309" strokeWidth="4" />
            <circle cx="72" cy="54" r="11" fill="#fde047" stroke="#065f46" strokeWidth="3.5" />
            <line x1="72" y1="65" x2="72" y2="108" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="72" y1="78" x2="92" y2="108" stroke="#059669" strokeWidth="4" strokeLinecap="round" />
            {/* 다리 앞으로 곧게 뻗어 올림 */}
            <line x1="72" y1="108" x2="144" y2="92" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="72" y1="108" x2="102" y2="140" stroke="#065f46" strokeWidth="4" strokeLinecap="round" />
            <path d="M148 110 L148 86" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
            <polygon points="148,80 143,89 153,89" fill="#f59e0b" />
          </g>
        );
      case 'squat':
        return (
          <g>
            {/* 앉았다가 일어나기(스쿼트) */}
            <circle cx="90" cy="54" r="12" fill="#fde047" stroke="#065f46" strokeWidth="3.5" />
            <line x1="92" y1="66" x2="80" y2="104" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            {/* 팔 앞으로 나란히 */}
            <line x1="90" y1="74" x2="136" y2="74" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" />
            {/* 엉덩이 뒤로 빼며 무릎 굽힘 */}
            <polyline points="80,104 114,106 106,142" fill="none" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );
      case 'arm-twist':
        return (
          <g>
            {/* 양팔 벌려 몸통 비틀기 */}
            <circle cx="100" cy="40" r="12" fill="#fde047" stroke="#065f46" strokeWidth="3.5" />
            <line x1="100" y1="52" x2="100" y2="98" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="50" y1="66" x2="150" y2="66" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" />
            <polyline points="82,142 100,98 118,142" fill="none" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            {/* 좌우 회전 화살표 */}
            <path d="M68 44 Q100 28 132 44" fill="none" stroke="#f59e0b" strokeWidth="3" strokeDasharray="4 3" />
          </g>
        );
      case 'crossed-fold':
        return (
          <g>
            {/* 다리 꼬아 상체 앞으로 숙이기 */}
            <circle cx="122" cy="88" r="11" fill="#fde047" stroke="#065f46" strokeWidth="3.5" />
            <line x1="70" y1="126" x2="112" y2="96" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="112" y1="96" x2="138" y2="136" stroke="#059669" strokeWidth="4" strokeLinecap="round" />
            {/* 꼬아 앉은 다리 */}
            <polyline points="70,126 112,126 94,138" fill="none" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            <polyline points="70,126 124,136 82,138" fill="none" stroke="#059669" strokeWidth="4" strokeLinecap="round" />
          </g>
        );
      case 'side-stretch':
        return (
          <g>
            {/* 옆구리 늘이기 */}
            <circle cx="114" cy="44" r="12" fill="#fde047" stroke="#065f46" strokeWidth="3.5" />
            <path d="M98 98 Q102 72 112 56" fill="none" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            {/* 한 팔 머리 위로 기울임 */}
            <path d="M104 66 Q94 34 128 32" fill="none" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" />
            <polyline points="104,70 120,86 106,96" fill="none" stroke="#065f46" strokeWidth="4" strokeLinecap="round" />
            <polyline points="84,142 98,98 114,142" fill="none" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
          </g>
        );
      case 'toe-touch':
        return (
          <g>
            {/* 발끝 잡고 상체 숙이기 */}
            <circle cx="122" cy="84" r="11" fill="#fde047" stroke="#065f46" strokeWidth="3.5" />
            {/* 바닥에 쭉 편 다리 */}
            <line x1="62" y1="136" x2="148" y2="136" stroke="#065f46" strokeWidth="5" strokeLinecap="round" />
            {/* 상체 앞으로 숙여 발끝 잡음 */}
            <path d="M62 136 Q86 102 114 92" fill="none" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="112" y1="94" x2="146" y2="132" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" />
          </g>
        );
      case 'band-ankle':
        return (
          <g>
            {/* 앉아 밴드 잡고 발목 당기기 */}
            <circle cx="72" cy="64" r="11" fill="#fde047" stroke="#065f46" strokeWidth="3.5" />
            <line x1="68" y1="136" x2="72" y2="75" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="68" y1="136" x2="144" y2="136" stroke="#065f46" strokeWidth="5" strokeLinecap="round" />
            <line x1="72" y1="90" x2="104" y2="106" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" />
            {/* 수건/밴드 연결 */}
            <polyline points="104,106 144,124 144,136" fill="none" stroke="#f59e0b" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        );
      case 'cobra-stretch':
        return (
          <g>
            {/* 엎드려 허리 뒤로 젖히기 */}
            <circle cx="136" cy="68" r="11" fill="#fde047" stroke="#065f46" strokeWidth="3.5" />
            {/* 하체는 바닥, 상체는 부드럽게 들어올림 */}
            <path d="M46 136 L98 136 Q122 132 132 78" fill="none" stroke="#065f46" strokeWidth="5" strokeLinecap="round" />
            <line x1="126" y1="94" x2="128" y2="138" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" />
            <path d="M150 96 Q156 76 146 60" fill="none" stroke="#f59e0b" strokeWidth="3" strokeDasharray="3 3" />
          </g>
        );
      case 'long-jump':
      default:
        return (
          <g>
            {/* 제자리에서 점프하며 멀리 뛰기 */}
            <circle cx="114" cy="48" r="11" fill="#fde047" stroke="#065f46" strokeWidth="3.5" />
            <line x1="110" y1="58" x2="96" y2="96" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" />
            <line x1="108" y1="68" x2="142" y2="60" stroke="#059669" strokeWidth="4.5" strokeLinecap="round" />
            <polyline points="96,96 122,108 118,128" fill="none" stroke="#065f46" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M50 138 Q92 92 146 138" fill="none" stroke="#f59e0b" strokeWidth="3" strokeDasharray="5 4" />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 200 160"
      className={className}
      role="img"
      aria-label={`${title} 동작 일러스트`}
    >
      <rect x="4" y="4" width="192" height="152" rx="18" fill="#ecfdf5" stroke="#a7f3d0" strokeWidth="2" />
      {/* 바닥 기준선 */}
      <line x1="24" y1="142" x2="176" y2="142" stroke="#6ee7b7" strokeWidth="3" strokeLinecap="round" />
      {renderPose()}
    </svg>
  );
}
