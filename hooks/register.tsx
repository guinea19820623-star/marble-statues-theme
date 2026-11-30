import type { EngineInterface, Register, ThemeSetArgs } from 'claude-code'

import { makeColors } from './make-colors.js'
import { SCENES } from './scenes.js'

// 藝術雕像 / Marble Statues: marble statues rise out of the night. Seven plates: the
// Venus de Milo, the Caryatid of the Erechtheion, the muse Polyhymnia and
// Demosthenes (right, title lower left), Michelangelo's Moses, Athena
// Giustiniani and the Augustus of Prima Porta (left, title lower right). Above the prompt, one button per
// statue: the statue on show rises again; another one fades the current statue
// into the dark and that statue rises instead. "Bach's Air" at the far right
// plays Bach's Air (United States Air Force Band, public domain); press again
// to stop.
const { theme, problems } = makeColors({
  label: '藝術雕像',
  id: 'marble-statues',
  only: 'dark',
  roles: { accent: '#d6b46a', danger: '#e2585d', success: '#6fae86', warning: '#d9a650', pro: '#a993e6' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#10131d',
        'surface-1': '#151927',
        'surface-2': '#1a1f30',
        'surface-3': '#1d2335',
        'text-primary': '#e9ecf7',
        'text-secondary': '#c4c9dc',
        'text-muted': '#9ca3bb',
      },
    },
  },
})

const SCENE = 'marble-statues'
// Each opening (rise from the dark) ends about 10 seconds in.
const OPENING_MS = 12_000
// Each dissolve (sink back into the dark) takes about 2.5 seconds.
const DISSOLVE_MS = 2_700
const MUSIC = 'sounds/bach-air.mp3'

type Statue = 'venus' | 'moses' | 'athena' | 'caryatid' | 'augustus' | 'polyhymnia' | 'demosthenes'
// 按鈕的順序與名字（按鈕用英文，看不懂中文的人也懂）、背景的替代文字、指令
const STATUES: { id: Statue; label: string; alt: string; describe: string }[] = [
  { id: 'venus', label: 'Venus', alt: '夜色裡一尊白色大理石的米羅的維納斯立在右側，左下用金色寫著 Venus de Milo', describe: '米羅的維納斯' },
  { id: 'moses', label: 'Moses', alt: '夜色裡米開朗基羅的摩西坐在左側，下半身沒入黑暗，右下用金色寫著 Moses', describe: '米開朗基羅的摩西' },
  { id: 'athena', label: 'Athena', alt: '夜色裡戴頭盔、持長矛的雅典娜立在左側，右下用金色寫著 Athena', describe: '雅典娜（朱斯提尼亞尼的密涅瓦）' },
  { id: 'caryatid', label: 'Caryatid', alt: '夜色裡雅典衛城厄瑞克忒翁神廟的女像柱立在右側，左下用金色寫著 Caryatid', describe: '雅典衛城的女像柱' },
  { id: 'augustus', label: 'Augustus', alt: '夜色裡身穿鎧甲、抬手演說的奧古斯都立在左側，右下用金色寫著 Augustus', describe: '第一門的奧古斯都' },
  { id: 'polyhymnia', label: 'Polyhymnia', alt: '夜色裡裹著長袍、倚著岩石沉思的繆思波麗海妮雅立在右側，左下用金色寫著 Polyhymnia', describe: '繆思波麗海妮雅' },
  { id: 'demosthenes', label: 'Demosthenes', alt: '夜色裡裹著長袍、低頭握著卷軸的演說家狄摩西尼立在右側，左下用金色寫著 Demosthenes', describe: '演說家狄摩西尼' },
]
const ALT = Object.fromEntries(STATUES.map(s => [s.id, s.alt])) as Record<Statue, string>

const look: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: SCENE, glass: { blur: 14, opacity: 0.6 } },
  overrideColorScheme: 'dark',
}

type Phase = 'opening' | 'still' | 'dissolve'
// statue: the one on show (during a dissolve, the one sinking); play: counts
// drawings so each is a new picture; active: whether this theme stands;
// playing: the music now playing, to stop it
type Show = { statue: Statue; phase: Phase; play: number; active: boolean; timer?: { cancel: () => void }; playing?: AbortController }

const isMine = (args: ThemeSetArgs) => {
  const b = args.backdrop

  return typeof b === 'object' && b !== null && 'scene' in b && b.scene === SCENE
}

// A new id on the root each play, so the app does not reuse a finished picture.
const tag = (svg: string, play: number) => svg.replace('<svg ', `<svg id="s${play}" `)

function openPlate($: EngineInterface, st: Show) {
  st.timer?.cancel()
  st.play += 1
  st.phase = 'opening'
  $.ui.invalidate('ui.render')
  st.timer = $.clock.after(OPENING_MS, () => {
    st.phase = 'still'
    $.ui.invalidate('ui.render')
  })
}

function follow($: EngineInterface, st: Show, active: boolean) {
  if (st.active !== active) {
    st.active = active
    if (!active) {
      st.playing?.abort()
    }
    $.ui.invalidate('ui.render')
  }
}

// The statue on show sinks into the dark, then `target` rises (the same one: it rises again).
function choose($: EngineInterface, st: Show, target: Statue) {
  if (st.phase === 'dissolve') {
    return
  }
  st.timer?.cancel()
  st.play += 1
  st.phase = 'dissolve'
  $.ui.invalidate('ui.render')
  st.timer = $.clock.after(DISSOLVE_MS, () => {
    st.statue = target
    openPlate($, st)
  })
}

// Windows: the engine has no player there, so Windows' own media player plays
// the music, in a PowerShell that writes a dot a quarter second while it plays.
const winPlayer = (file: string) => [
  'powershell.exe', '-NoProfile', '-NonInteractive', '-Command',
  [
    'Add-Type -AssemblyName PresentationCore',
    '$p = New-Object System.Windows.Media.MediaPlayer',
    `$p.Open([uri]'${file.replace(/'/g, "''")}')`,
    '$p.Volume = 0.8',
    '$p.Play()',
    'for ($i = 0; $i -lt 1000; $i++) { Start-Sleep -Milliseconds 250; if ($p.NaturalDuration.HasTimeSpan -and $p.Position -ge $p.NaturalDuration.TimeSpan) { break }; [Console]::Out.Write("."); [Console]::Out.Flush() }',
    '$p.Close()',
  ].join('; '),
]

async function playMusic($: EngineInterface, signal: AbortSignal) {
  // a drive letter (C:\...) says the host is Windows
  if (!/^[A-Za-z]:[\\/]/.test($.plugin.root)) {
    await $.audio.play({ asset: MUSIC }, { signal })

    return
  }

  const child = $.process.spawn({ argv: winPlayer(`${$.plugin.root}/${MUSIC}`.replace(/\//g, '\\')) })

  for await (const piece of child) {
    if (signal.aborted) {
      break
    }
    if ('stream' in piece && piece.stream === 'stderr') {
      throw new Error(piece.text.trim().split('\n')[0] ?? 'PowerShell')
    }
  }
}

// The music: plays once; pressed while playing, it stops.
async function music($: EngineInterface, st: Show) {
  if (st.playing !== undefined) {
    st.playing.abort()

    return
  }

  const playing = new AbortController()

  st.playing = playing
  $.ui.invalidate('ui.render')
  try {
    await playMusic($, playing.signal)
  } catch (error) {
    $.ui.toast(`音樂放不出來：${error instanceof Error ? error.message : String(error)}`)
  } finally {
    if (st.playing === playing) {
      st.playing = undefined
      $.ui.invalidate('ui.render')
    }
  }
}

// The command for one statue: the same as its button.
function statueCommand($: EngineInterface, st: Show, id: Statue) {
  if (!st.active) {
    return { text: '現在用的不是藝術雕像外觀。' }
  }
  choose($, st, id)

  return { text: `${STATUES.find(s => s.id === id)?.describe ?? id}。` }
}

export const register: Register = (on) => {
  const st: Show = { statue: 'venus', phase: 'opening', play: 0, active: false }

  // Every theme set, heard or made, takes the next number, and only the newest one
  // that was not refused decides whether this theme stands: when two mods start at
  // once, the answer to an older set can come back after a newer one was heard.
  let sets = 0
  let decided = 0

  on('theme.set', async ($, e, next) => {
    const turn = ++sets
    const result = await next(e)

    if (!('deny' in result) && turn > decided) {
      decided = turn
      follow($, st, isMine(e))
    }

    return result
  })

  on('theme.clear', async ($, e, next) => {
    const turn = ++sets
    const result = await next(e)

    if (!('deny' in result) && turn > decided) {
      decided = turn
      follow($, st, false)
    }

    return result
  })

  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))

    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }
    for (const s of STATUES) {
      await $.command.register({ name: `statue-${s.id}`, description: `${s.describe}（正在顯示時就重新浮現）` })
    }
    await $.command.register({ name: 'statue-music', description: '播放或停止巴哈《G 弦之歌》（美國空軍樂隊，公有領域）' })
    const turn = ++sets
    const set = await $.theme.set(look)

    if (!set.isDrawn) {
      $.ui.status(set.reason)
    }
    // The mod's own set may not pass through its own theme.set hook; if it did, or a newer set
    // was heard meanwhile, that one has decided already.
    if (turn > decided) {
      decided = turn
      follow($, st, set.isDrawn || set.requestId !== undefined)
    }
    openPlate($, st)

    return next(e)
  })

  on('command.run', { command: 'statue-venus' }, async $ => statueCommand($, st, 'venus'))
  on('command.run', { command: 'statue-moses' }, async $ => statueCommand($, st, 'moses'))
  on('command.run', { command: 'statue-athena' }, async $ => statueCommand($, st, 'athena'))
  on('command.run', { command: 'statue-caryatid' }, async $ => statueCommand($, st, 'caryatid'))
  on('command.run', { command: 'statue-augustus' }, async $ => statueCommand($, st, 'augustus'))
  on('command.run', { command: 'statue-polyhymnia' }, async $ => statueCommand($, st, 'polyhymnia'))
  on('command.run', { command: 'statue-demosthenes' }, async $ => statueCommand($, st, 'demosthenes'))

  on('command.run', { command: 'statue-music' }, async $ => {
    if (!st.active) {
      return { text: '現在用的不是藝術雕像外觀。' }
    }
    void music($, st)

    return { text: st.playing === undefined ? '巴哈《G 弦之歌》停止。' : '巴哈《G 弦之歌》。' }
  })

  // 輸入框上方：左邊是雕像，最右邊是音樂
  on('ui.render', { component: 'AbovePrompt' }, ($, e, next) => {
    if (!st.active || e.surface !== 'desktop' || e.props.hasSurvey) {
      return next(e)
    }

    const { Box, Button } = $.ui.resolve(e)

    return (
      <Box flexDirection="row" justifyContent="space-between" width="100%">
        <Box flexDirection="row" gap="md">
          {STATUES.map(s => <Button key={`statue-${s.id}`} label={s.label} onPress={() => choose($, st, s.id)} />)}
        </Box>
        <Button key="statue-music" label={st.playing === undefined ? "Bach's Air" : 'Stop'} onPress={() => void music($, st)} />
      </Box>
    )
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.scene !== SCENE) {
      return next(e)
    }

    const { Svg } = $.ui.resolve(e)
    const plate = SCENES[st.statue]
    const source = st.phase === 'opening' ? plate.opening : st.phase === 'dissolve' ? plate.dissolve : plate.still

    return <Svg source={tag(source, st.play)} alt={ALT[st.statue]} />
  })
}
