type TangtanMascotProps = {
  variant: 'default' | 'thinking' | 'celebrate' | 'comfort'
  size?: 'sm' | 'md' | 'lg'
  shape?: 'avatar' | 'portrait'
  label?: string
}

const avatarSizeClassNames = {
  sm: {
    frame: 'h-10 w-10',
    inner: 'h-9 w-9',
    coat: 'h-[13px] w-[21px]',
    head: 'h-[18px] w-[17px]',
    hatTop: 'h-[8px] w-[13px]',
    hatBrim: 'h-[3px] w-[18px]',
    eye: 'h-[2px] w-[2px]',
    mouth: 'w-[7px]',
  },
  md: {
    frame: 'h-16 w-16',
    inner: 'h-14 w-14',
    coat: 'h-[20px] w-[34px]',
    head: 'h-[28px] w-[24px]',
    hatTop: 'h-[12px] w-[18px]',
    hatBrim: 'h-[4px] w-[28px]',
    eye: 'h-[3px] w-[3px]',
    mouth: 'w-[10px]',
  },
  lg: {
    frame: 'h-20 w-20',
    inner: 'h-[4.5rem] w-[4.5rem]',
    coat: 'h-[24px] w-[40px]',
    head: 'h-[32px] w-[28px]',
    hatTop: 'h-[14px] w-[21px]',
    hatBrim: 'h-[5px] w-[32px]',
    eye: 'h-[3px] w-[3px]',
    mouth: 'w-[11px]',
  },
} as const

const portraitSizeClassNames = {
  lg: {
    frame: 'h-[15rem] w-full max-w-[15rem] sm:h-[16rem] sm:max-w-[16rem] lg:h-[17rem] lg:max-w-[17rem]',
  },
} as const

const variantClassNames = {
  default: {
    aura: 'from-[#f6dfbe]/86 via-[#f6dfbe]/22 to-transparent',
    ring: 'border-[#d9b57c]',
    panel: 'from-[#fff7ea] via-[#f4e4cb] to-[#e8cfac]',
    hair: 'from-[#7f583e] via-[#a56d4b] to-[#d39a71]',
    hat: 'from-[#5b2f25] via-[#7a4735] to-[#3f211a]',
    hatBand: 'bg-[#ddc39a]',
    face: 'from-[#f7dcc5] to-[#e8b692]',
    coat: 'from-[#31476b] via-[#253a58] to-[#16253d]',
    cape: 'from-[#69453c] via-[#845245] to-[#4f2d28]',
    shirt: 'from-[#fff5e8] to-[#eddac1]',
    tie: 'bg-[#7a2531]',
    eye: 'bg-[#35231b]',
    mouth: 'border-[#8e5e47]',
    cheek: 'bg-[#cf8d77]/55',
    accent: 'bg-[#e3c16e]',
  },
  thinking: {
    aura: 'from-[#dce6df]/88 via-[#dce6df]/24 to-transparent',
    ring: 'border-[#bfc5b2]',
    panel: 'from-[#f5f4ee] via-[#e2ddcf] to-[#cbc2ae]',
    hair: 'from-[#6d665f] via-[#928676] to-[#b6a18b]',
    hat: 'from-[#46505a] via-[#66717d] to-[#2f3740]',
    hatBand: 'bg-[#d2d9dd]',
    face: 'from-[#f3dbc3] to-[#deb18d]',
    coat: 'from-[#57666c] via-[#45565d] to-[#2a363d]',
    cape: 'from-[#7e8e8e] via-[#68787a] to-[#49585a]',
    shirt: 'from-[#fcfaf5] to-[#ddd6c8]',
    tie: 'bg-[#516071]',
    eye: 'bg-[#2e2b28]',
    mouth: 'border-[#74685d]',
    cheek: 'bg-[#bf9484]/45',
    accent: 'bg-[#cbb384]',
  },
  celebrate: {
    aura: 'from-[#f7d991]/88 via-[#f7d991]/24 to-transparent',
    ring: 'border-[#d8a54c]',
    panel: 'from-[#fff6df] via-[#f6dfb3] to-[#e8bb72]',
    hair: 'from-[#7d4932] via-[#ad6a45] to-[#e1a174]',
    hat: 'from-[#4d2530] via-[#7a2f47] to-[#32131f]',
    hatBand: 'bg-[#f7d47f]',
    face: 'from-[#f7dcc6] to-[#ebb78d]',
    coat: 'from-[#5f1e2a] via-[#7d2a37] to-[#44131c]',
    cape: 'from-[#9b3f33] via-[#bc604e] to-[#6a241f]',
    shirt: 'from-[#fff7ea] to-[#ecd9b8]',
    tie: 'bg-[#f0c768]',
    eye: 'bg-[#321d16]',
    mouth: 'border-[#9a5d33]',
    cheek: 'bg-[#db896b]/65',
    accent: 'bg-[#ffe6a6]',
  },
  comfort: {
    aura: 'from-[#e7e0d6]/88 via-[#e7e0d6]/24 to-transparent',
    ring: 'border-[#cdb79d]',
    panel: 'from-[#f9f4eb] via-[#ece0ce] to-[#dccbb6]',
    hair: 'from-[#6e584a] via-[#8a705f] to-[#b4937d]',
    hat: 'from-[#544138] via-[#74584b] to-[#3e2f29]',
    hatBand: 'bg-[#d7ccb6]',
    face: 'from-[#f3ddc7] to-[#ddb896]',
    coat: 'from-[#6f5d6a] via-[#594a55] to-[#3d313d]',
    cape: 'from-[#9a837a] via-[#826f68] to-[#5d4e4a]',
    shirt: 'from-[#fdf8f0] to-[#e6ddd1]',
    tie: 'bg-[#7a5f6e]',
    eye: 'bg-[#302621]',
    mouth: 'border-[#836b5d]',
    cheek: 'bg-[#cb9a88]/45',
    accent: 'bg-[#efe1cb]',
  },
} as const

function DetectiveAvatar({
  label,
  size,
  variant,
}: {
  label: string
  size: keyof typeof avatarSizeClassNames
  variant: keyof typeof variantClassNames
}) {
  const sizeClassNames = avatarSizeClassNames[size]
  const variantClasses = variantClassNames[variant]

  return (
    <div aria-label={label} className={`relative grid place-items-center ${sizeClassNames.frame}`} role="img">
      <div
        className={`absolute inset-[6%] rounded-full bg-[radial-gradient(circle_at_top,var(--tw-gradient-stops))] ${variantClasses.aura}`}
      />
      <div
        className={`relative overflow-hidden rounded-full border bg-[linear-gradient(180deg,rgba(255,255,255,0.58),rgba(255,247,235,0.12)),linear-gradient(180deg,rgba(255,253,249,0.92),rgba(243,226,197,0.9))] shadow-[0_8px_18px_rgba(52,33,20,0.16)] ${sizeClassNames.inner} ${variantClasses.ring}`}
      >
        <div className={`absolute inset-x-[8%] top-[10%] h-[72%] rounded-[46%] bg-gradient-to-b ${variantClasses.panel}`} />
        <div className={`absolute inset-x-[19%] top-[18%] h-[38%] rounded-[48%] bg-gradient-to-b ${variantClasses.hair}`} />
        <div className={`absolute bottom-[12%] left-1/2 -translate-x-1/2 rounded-t-[48%] ${sizeClassNames.coat} bg-gradient-to-b ${variantClasses.cape}`} />
        <div className={`absolute bottom-[14%] left-1/2 -translate-x-1/2 rounded-t-[38%] ${sizeClassNames.coat} bg-gradient-to-b ${variantClasses.coat}`} />
        <div className="absolute bottom-[13%] left-1/2 h-[30%] w-[22%] -translate-x-1/2 rounded-t-[38%] bg-gradient-to-b from-white/90 to-white/55" />
        <div className={`absolute bottom-[24%] left-1/2 h-[10%] w-[12%] -translate-x-1/2 rotate-45 rounded-sm ${variantClasses.tie}`} />
        <div className={`absolute left-1/2 top-[26%] -translate-x-1/2 rounded-[46%] border ${sizeClassNames.head} bg-gradient-to-b ${variantClasses.face} ${variantClasses.ring}`} />
        <div className={`absolute left-1/2 top-[18%] -translate-x-1/2 rounded-t-[999px] ${sizeClassNames.hatTop} bg-gradient-to-b ${variantClasses.hat}`} />
        <div className={`absolute left-1/2 top-[27%] -translate-x-1/2 rounded-full ${sizeClassNames.hatBrim} ${variantClasses.hatBand}`} />
        <div className="absolute left-[38%] top-[44%] flex gap-[6px]">
          <span className={`block rounded-full ${sizeClassNames.eye} ${variantClasses.eye}`} />
          <span className={`block rounded-full ${sizeClassNames.eye} ${variantClasses.eye}`} />
        </div>
        <div className={`absolute left-[34%] top-[50%] h-[7%] w-[10%] rounded-full ${variantClasses.cheek}`} />
        <div className={`absolute right-[34%] top-[50%] h-[7%] w-[10%] rounded-full ${variantClasses.cheek}`} />
        <div
          className={`absolute left-1/2 top-[57%] h-[7px] -translate-x-1/2 rounded-b-full border-b-[2px] ${sizeClassNames.mouth} ${variantClasses.mouth}`}
        />
        <div className={`absolute right-[16%] top-[15%] h-[12%] w-[12%] rounded-full ${variantClasses.accent} shadow-[0_0_0_2px_rgba(255,255,255,0.32)]`} />
      </div>
    </div>
  )
}

function DetectivePortrait({
  label,
  variant,
}: {
  label: string
  variant: keyof typeof variantClassNames
}) {
  const variantClasses = variantClassNames[variant]
  const sizeClassNames = portraitSizeClassNames.lg

  return (
    <div aria-label={label} className={`relative ${sizeClassNames.frame}`} role="img">
      <div
        className={`absolute inset-x-[10%] top-[4%] h-[40%] rounded-[46%] bg-[radial-gradient(circle_at_center,var(--tw-gradient-stops))] ${variantClasses.aura}`}
      />
      <div className="absolute bottom-[4%] left-1/2 h-[18%] w-[74%] -translate-x-1/2 rounded-[48%] bg-[radial-gradient(circle_at_center,rgba(95,62,37,0.18),transparent_72%)]" />
      <div className={`absolute bottom-[12%] left-1/2 h-[45%] w-[74%] -translate-x-1/2 rounded-[40%_40%_22%_22%] bg-gradient-to-b ${variantClasses.cape} shadow-[0_18px_28px_rgba(62,37,24,0.16)]`} />
      <div className={`absolute bottom-[14%] left-1/2 h-[38%] w-[56%] -translate-x-1/2 rounded-[34%_34%_18%_18%] bg-gradient-to-b ${variantClasses.coat}`} />
      <div className="absolute bottom-[16%] left-1/2 h-[24%] w-[16%] -translate-x-1/2 rounded-[22%] bg-gradient-to-b from-white/92 to-white/60" />
      <div className={`absolute bottom-[28%] left-1/2 h-[10%] w-[8%] -translate-x-1/2 rotate-45 rounded-sm ${variantClasses.tie}`} />
      <div className={`absolute left-1/2 top-[18%] h-[28%] w-[34%] -translate-x-1/2 rounded-[48%] bg-gradient-to-b ${variantClasses.hair}`} />
      <div className={`absolute left-[26%] top-[27%] h-[36%] w-[22%] rounded-[48%_42%_56%_38%] bg-gradient-to-b ${variantClasses.hair} opacity-92`} />
      <div className={`absolute right-[26%] top-[27%] h-[36%] w-[22%] rounded-[42%_48%_38%_56%] bg-gradient-to-b ${variantClasses.hair} opacity-92`} />
      <div className={`absolute left-1/2 top-[20%] h-[24%] w-[24%] -translate-x-1/2 rounded-[42%] border bg-gradient-to-b ${variantClasses.face} ${variantClasses.ring}`} />
      <div className={`absolute left-1/2 top-[10%] h-[12%] w-[20%] -translate-x-1/2 rounded-t-[999px] bg-gradient-to-b ${variantClasses.hat} shadow-[0_6px_12px_rgba(45,27,18,0.18)]`} />
      <div className={`absolute left-1/2 top-[18%] h-[4%] w-[34%] -translate-x-1/2 rounded-full ${variantClasses.hatBand}`} />
      <div className="absolute left-[42%] top-[30%] flex gap-[8px]">
        <span className={`block h-[4px] w-[4px] rounded-full ${variantClasses.eye}`} />
        <span className={`block h-[4px] w-[4px] rounded-full ${variantClasses.eye}`} />
      </div>
      <div className={`absolute left-[39%] top-[35%] h-[3.2%] w-[5%] rounded-full ${variantClasses.cheek}`} />
      <div className={`absolute right-[39%] top-[35%] h-[3.2%] w-[5%] rounded-full ${variantClasses.cheek}`} />
      <div className={`absolute left-1/2 top-[39%] h-[8px] w-[14px] -translate-x-1/2 rounded-b-full border-b-[2px] ${variantClasses.mouth}`} />
      <div className={`absolute right-[20%] top-[17%] h-[7%] w-[7%] rounded-full ${variantClasses.accent} shadow-[0_0_0_3px_rgba(255,255,255,0.26)]`} />
      <div className={`absolute left-[19%] top-[22%] h-[5%] w-[5%] rotate-12 rounded-full ${variantClasses.accent} opacity-80`} />
    </div>
  )
}

function TangtanMascot({
  variant,
  size = 'md',
  shape = 'avatar',
  label = '汤探形象',
}: TangtanMascotProps) {
  if (shape === 'portrait') {
    return <DetectivePortrait label={label} variant={variant} />
  }

  return <DetectiveAvatar label={label} size={size} variant={variant} />
}

export default TangtanMascot
