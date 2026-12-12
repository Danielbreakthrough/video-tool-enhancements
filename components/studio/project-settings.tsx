'use client'

import { useId } from 'react'
import { Input } from '@/components/ui/input'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { THEMES, TRANSITION_LABELS, TRANSITIONS, VOICES, type Project, type ThemeId } from '@/lib/studio-types'
import type { Studio } from '@/hooks/use-studio'
import { Field, FilePick, SelectField, SliderField, SwitchField } from './fields'

function ThemePicker({ value, onChange }: { value: ThemeId; onChange: (v: ThemeId) => void }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium">Board theme</legend>
      <div className="grid grid-cols-3 gap-2">
        {(Object.keys(THEMES) as ThemeId[]).map((id) => {
          const t = THEMES[id]
          return (
            <button
              key={id}
              type="button"
              aria-pressed={value === id}
              onClick={() => onChange(id)}
              className={cn(
                'flex flex-col overflow-hidden rounded-md border-2 text-left transition',
                value === id ? 'border-primary' : 'border-transparent hover:border-border',
              )}
            >
              <span className="flex h-12 flex-col items-center justify-center gap-1 font-hand text-base font-bold" style={{ background: `linear-gradient(${t.bgTop}, ${t.bgBot})`, color: t.ink }}>
                <span className="h-1.5 w-10 rounded-full" style={{ background: t.bannerBg }} />
                <span className="leading-none">
                  Abc <span style={{ color: t.accent }}>xyz</span>
                </span>
              </span>
              <span className="bg-muted px-1.5 py-1 text-xs">{t.label}</span>
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export function ProjectSettings({ studio }: { studio: Studio }) {
  const { project: p, update, assets } = studio
  const bannerId = useId()
  const handleId = useId()
  const set = <K extends keyof Project>(k: K) => (v: Project[K]) => update({ [k]: v } as Partial<Project>)
  const customVoice = !VOICES.some((v) => v.id === p.voice)

  return (
    <Tabs defaultValue="look" className="gap-4">
      <TabsList className="w-full">
        <TabsTrigger value="look">Look</TabsTrigger>
        <TabsTrigger value="motion">Motion</TabsTrigger>
        <TabsTrigger value="audio">Audio</TabsTrigger>
        <TabsTrigger value="youtube">YouTube</TabsTrigger>
      </TabsList>

      <TabsContent value="look" className="flex flex-col gap-5">
        <Field label="Main banner" htmlFor={bannerId} hint="Shown on every board. Leave empty for no banner.">
          <Input id={bannerId} value={p.banner} onChange={(e) => update({ banner: e.target.value })} />
        </Field>
        <SelectField
          label="Banner style"
          value={p.bannerStyle}
          onChange={set('bannerStyle')}
          options={[
            { value: 'tag', label: 'Floating tag' },
            { value: 'ribbon', label: 'Full-width ribbon' },
            { value: 'marker', label: 'Highlighter marker' },
          ]}
        />
        <ThemePicker value={p.theme} onChange={(id) => update({ theme: id, hand: THEMES[id].hand })} />
        <div className="grid grid-cols-2 gap-3">
          <SelectField
            label="Format"
            value={p.aspect}
            onChange={set('aspect')}
            options={[
              { value: '16:9', label: '16:9 YouTube' },
              { value: '9:16', label: '9:16 Shorts' },
              { value: '1:1', label: '1:1 Square' },
            ]}
          />
          <SelectField
            label="Quality"
            value={p.quality}
            onChange={set('quality')}
            options={[
              { value: 'draft', label: 'Draft (fast)' },
              { value: '720p', label: '720p' },
              { value: '1080p', label: '1080p (slow)' },
            ]}
          />
        </div>
        <SwitchField label="Drawing hand" hint="A hand holding a marker writes the text." checked={p.hand} onChange={set('hand')} />
        <FilePick label="Custom hand image" accept="image/png" file={assets.hand} onChange={(f) => studio.setAsset('hand', f)} hint="Transparent PNG, pen tip at the top-left corner." />
      </TabsContent>

      <TabsContent value="motion" className="flex flex-col gap-5">
        <SelectField
          label="Scene transition"
          value={p.transition}
          onChange={set('transition')}
          options={[{ value: 'auto', label: TRANSITION_LABELS.auto }, ...TRANSITIONS.map((t) => ({ value: t, label: TRANSITION_LABELS[t] }))]}
          hint="Each scene can also pick its own transition."
        />
        <SliderField label="Transition length" value={p.transitionSecs} min={0.3} max={2.5} step={0.1} onChange={set('transitionSecs')} format={(v) => `${v.toFixed(1)}s`} />
        <SliderField label="Writing speed" value={p.drawSpeed} min={0.3} max={3} step={0.1} onChange={set('drawSpeed')} format={(v) => `${v.toFixed(1)}×`} />
        <SelectField
          label="Default timing"
          value={p.mode}
          onChange={set('mode')}
          options={[
            { value: 'then', label: 'Write, then speak' },
            { value: 'together', label: 'Write while speaking' },
          ]}
        />
      </TabsContent>

      <TabsContent value="audio" className="flex flex-col gap-5">
        <SwitchField label="Narration voice" hint="Free neural text-to-speech." checked={!p.noVoice} onChange={(v) => update({ noVoice: !v })} />
        {!p.noVoice && (
          <>
            <SelectField
              label="Voice"
              value={customVoice ? 'custom' : p.voice}
              onChange={(v) => update({ voice: v === 'custom' ? 'en-US-GuyNeural ' : v })}
              options={[...VOICES.map((v) => ({ value: v.id, label: v.label })), { value: 'custom', label: 'Other voice ID…' }]}
            />
            {customVoice && (
              <Input aria-label="Custom voice ID" value={p.voice.trim()} onChange={(e) => update({ voice: e.target.value })} placeholder="e.g. en-KE-ChilembaNeural" />
            )}
            <SliderField label="Speaking speed" value={p.rate} min={-50} max={50} step={5} onChange={set('rate')} format={(v) => `${v > 0 ? '+' : ''}${v}%`} />
            <SliderField label="Pitch" value={p.pitch} min={-30} max={30} step={2} onChange={set('pitch')} format={(v) => `${v > 0 ? '+' : ''}${v} Hz`} />
          </>
        )}
        <FilePick label="Background music" accept="audio/mpeg,audio/wav,audio/mp4,audio/ogg,.m4a" file={assets.music} onChange={(f) => studio.setAsset('music', f)} hint="Loops for the whole video and fades out at the end." />
        {assets.music && (
          <>
            <SliderField label="Music volume" value={p.musicVolume} min={0} max={1} step={0.05} onChange={set('musicVolume')} format={(v) => `${Math.round(v * 100)}%`} />
            <SwitchField label="Duck music under voice" hint="Lowers the music automatically while the narrator speaks." checked={p.duck} onChange={set('duck')} />
          </>
        )}
        <SwitchField label="Sound effects" hint="Marker squeak, whoosh on transitions, pop on banners, click on subscribe." checked={p.sfx} onChange={set('sfx')} />
        {p.sfx && <SliderField label="Effects volume" value={p.sfxVolume} min={0} max={1.5} step={0.05} onChange={set('sfxVolume')} format={(v) => `${Math.round(v * 100)}%`} />}
      </TabsContent>

      <TabsContent value="youtube" className="flex flex-col gap-5">
        <SwitchField label="Burned-in captions" hint="Subtitles drawn on the video. An .srt file is always exported too." checked={p.captions} onChange={set('captions')} />
        <SwitchField label="Progress bar" hint="Thin bar along the bottom that keeps viewers watching." checked={p.progressBar} onChange={set('progressBar')} />
        <Field label="Channel handle watermark" htmlFor={handleId}>
          <Input id={handleId} value={p.handle} placeholder="@yourchannel" onChange={(e) => update({ handle: e.target.value })} />
        </Field>
        <FilePick label="Logo watermark" accept="image/png,image/webp" file={assets.logo} onChange={(f) => studio.setAsset('logo', f)} hint="Small logo in the corner. Transparent PNG works best." />
        {(p.handle || assets.logo) && (
          <SliderField label="Watermark opacity" value={p.watermarkOpacity} min={0.1} max={1} step={0.05} onChange={set('watermarkOpacity')} format={(v) => `${Math.round(v * 100)}%`} />
        )}
        <p className="rounded-md bg-muted p-3 text-xs leading-relaxed text-muted-foreground">
          Every render also gives you YouTube chapter timestamps (from scene banners) and a thumbnail image, ready to paste into your video description.
        </p>
      </TabsContent>
    </Tabs>
  )
}
