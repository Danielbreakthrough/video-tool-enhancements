'use client'

import { useId } from 'react'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Separator } from '@/components/ui/separator'
import { sceneNotices } from '@/lib/studio-estimate'
import { SCENE_TYPES, TRANSITION_LABELS, TRANSITIONS, type Scene, type SceneType } from '@/lib/studio-types'
import type { Studio } from '@/hooks/use-studio'
import { Field, FilePick, NoticeList, SelectField, SliderField, SwitchField } from './fields'

const MARKUP_HELP = (
  <>
    {'Start a line with '}
    <code className="rounded bg-muted px-1">*</code>
    {' red underline, '}
    <code className="rounded bg-muted px-1">~</code>
    {' blue, '}
    <code className="rounded bg-muted px-1">!</code>
    {' highlighter, '}
    <code className="rounded bg-muted px-1">-</code>
    {' bullet, '}
    <code className="rounded bg-muted px-1">+</code>
    {' check mark.'}
  </>
)

function TextArea({ label, value, onChange, rows = 4, hint, placeholder }: { label: string; value: string; onChange: (v: string) => void; rows?: number; hint?: React.ReactNode; placeholder?: string }) {
  const id = useId()
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <Textarea id={id} rows={rows} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className="font-hand text-lg leading-snug" />
    </Field>
  )
}

function TextInput({ label, value, onChange, placeholder, hint }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; hint?: string }) {
  const id = useId()
  return (
    <Field label={label} hint={hint} htmlFor={id}>
      <Input id={id} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </Field>
  )
}

export function SceneEditor({ studio, scene, index }: { studio: Studio; scene: Scene; index: number }) {
  const { project, assets } = studio
  const set = (patch: Partial<Scene>) => studio.updateScene(scene.id, patch)
  const hasImage = !!(scene.imageKey && assets.images[scene.imageKey])
  const notices = sceneNotices(project, scene, hasImage)

  const changeType = (type: SceneType) => {
    set({ type, imageKey: type === 'image' || type === 'sketch' ? scene.imageKey || Math.random().toString(36).slice(2, 10) : scene.imageKey })
  }

  return (
    <section aria-labelledby="scene-editor-heading" className="flex flex-col gap-5 rounded-xl border bg-card p-4 md:p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 id="scene-editor-heading" className="font-hand text-2xl font-bold">{`Scene ${index + 1}`}</h2>
        <div className="w-48">
          <SelectField label="Scene type" value={scene.type} onChange={changeType} options={SCENE_TYPES.map((t) => ({ value: t.type, label: t.label }))} />
        </div>
      </div>

      <NoticeList notices={notices} />

      <TextInput
        label="Scene banner"
        value={scene.title}
        onChange={(v) => set({ title: v })}
        placeholder="e.g. Match 1 (optional)"
        hint="Slides in as a tag at the top left. When text overflows, each extra board gets this banner with a page counter."
      />

      {scene.type === 'title' && (
        <>
          <TextInput label="Title" value={scene.text} onChange={(v) => set({ text: v })} />
          <TextArea label="Subtitle lines" rows={2} value={scene.lines} onChange={(v) => set({ lines: v })} />
        </>
      )}
      {(scene.type === 'lines' || scene.type === 'outro') && (
        <TextArea label="Board lines (one per line)" rows={6} value={scene.lines} onChange={(v) => set({ lines: v })} hint={MARKUP_HELP} />
      )}
      {scene.type === 'story' && (
        <TextArea label="Story text" rows={8} value={scene.text} onChange={(v) => set({ text: v })} hint="Write as much as you like. Text that does not fit is carried onto extra boards automatically, split between sentences." />
      )}
      {scene.type === 'quote' && (
        <>
          <TextArea label="Quote" rows={3} value={scene.text} onChange={(v) => set({ text: v })} />
          <TextInput label="Author" value={scene.author} onChange={(v) => set({ author: v })} />
        </>
      )}
      {scene.type === 'compare' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextArea label="Left column" rows={5} value={scene.lines} onChange={(v) => set({ lines: v })} hint="First line is the header." />
          <TextArea label="Right column" rows={5} value={scene.right} onChange={(v) => set({ right: v })} hint="First line is the header." />
        </div>
      )}
      {(scene.type === 'image' || scene.type === 'sketch') && (
        <>
          <FilePick
            label={scene.type === 'image' ? 'Photo' : 'Picture to sketch'}
            accept="image/png,image/jpeg,image/webp,image/gif"
            file={hasImage ? assets.images[scene.imageKey!] : undefined}
            onChange={(f) => scene.imageKey && studio.setImage(scene.imageKey, f)}
            hint={scene.type === 'sketch' ? 'Clear pictures with simple shapes look best when hand-drawn.' : 'Shown full screen with a slow zoom.'}
          />
          <TextArea label="Caption" rows={2} value={scene.lines} onChange={(v) => set({ lines: v })} hint={MARKUP_HELP} />
        </>
      )}

      <TextArea
        label="Narration (what the voice says)"
        rows={3}
        value={scene.say}
        onChange={(v) => set({ say: v })}
        placeholder="Leave empty to read the board text"
        hint="Tip: write how you would speak it. On overflow boards the narration is shared out across the pages."
      />

      <Separator />

      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField
          label="Enter transition"
          value={scene.transition || 'default'}
          onChange={(v) => set({ transition: v === 'default' ? '' : (v as Scene['transition']) })}
          options={[{ value: 'default', label: 'Project default' }, ...TRANSITIONS.map((t) => ({ value: t, label: TRANSITION_LABELS[t] }))]}
        />
        <SelectField
          label="Timing"
          value={scene.mode || 'default'}
          onChange={(v) => set({ mode: v === 'default' ? '' : (v as Scene['mode']) })}
          options={[
            { value: 'default', label: 'Project default' },
            { value: 'then', label: 'Write, then speak' },
            { value: 'together', label: 'Write while speaking' },
          ]}
        />
        <SelectField
          label="Alignment"
          value={scene.align || 'default'}
          onChange={(v) => set({ align: v === 'default' ? '' : (v as Scene['align']) })}
          options={[
            { value: 'default', label: 'Automatic' },
            { value: 'left', label: 'Left' },
            { value: 'center', label: 'Centre' },
          ]}
        />
      </div>
      <SliderField label="Extra pause at the end" value={scene.hold} min={0} max={10} step={0.5} onChange={(v) => set({ hold: v })} format={(v) => `${v}s`} />
      <SwitchField
        label="Use as YouTube thumbnail"
        hint="Exports a 1280×720 JPG of this board with the text finished."
        checked={scene.thumbnail}
        onChange={(v) => set({ thumbnail: v })}
      />
    </section>
  )
}
