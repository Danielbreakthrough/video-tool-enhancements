'use client'

import { useMemo, useState } from 'react'
import { Loader2, Sparkles, Trash2 } from 'lucide-react'
import { Field, SelectField } from '@/components/studio/fields'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { uid, type Character, type CharacterStage, type Project, type StageEntrance, type StageExit, type StagePosition } from '@/lib/studio-types'
import type { StoryDetails } from './story-project-details'

export interface StoryDraftScene {
  id: string
  title: string
  narration: string
  visualCue: string
  staging: CharacterStage[]
}

const positions: StagePosition[] = ['left', 'center', 'right']
const entrances: StageEntrance[] = ['fade', 'slide-left', 'slide-right', 'pop']
const exits: StageExit[] = ['fade', 'slide-left', 'slide-right', 'none']

function defaultStaging(characterIds: string[], visualCue: string): CharacterStage[] {
  const count = characterIds.length
  return characterIds.map((characterId, index) => ({
    characterId,
    action: visualCue,
    position: count === 1 ? 'center' : positions[index] ?? 'center',
    scale: count === 1 ? 1 : count === 2 ? 0.82 : 0.68,
    entrance: 'fade',
    exit: 'fade',
  }))
}

function wordsIn(text: string) {
  return text.trim().split(/\s+/).filter(Boolean).length
}

function splitManualScript(script: string, targetWords: number) {
  const targetScenes = Math.max(2, Math.round(targetWords / 150))
  const chunkSize = Math.max(70, Math.ceil(targetWords / targetScenes))
  const sentences = script
    .trim()
    .split(/\n\s*\n/)
    .flatMap((paragraph) => paragraph.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [])
    .map((sentence) => sentence.trim())
    .filter(Boolean)
  const scenes: string[] = []
  let chunk: string[] = []
  let count = 0
  for (const sentence of sentences) {
    const sentenceWords = wordsIn(sentence)
    if (chunk.length && count + sentenceWords > chunkSize) {
      scenes.push(chunk.join(' '))
      chunk = []
      count = 0
    }
    chunk.push(sentence)
    count += sentenceWords
  }
  if (chunk.length) scenes.push(chunk.join(' '))
  return scenes
}

function sceneFromSaved(scene: Project['scenes'][number]): StoryDraftScene {
  return {
    id: scene.id || uid(),
    title: scene.title || '',
    narration: scene.say || scene.text || '',
    visualCue: scene.visualCue || '',
    staging: scene.staging || [],
  }
}

export function StoryScriptReview({
  details,
  characters,
  savedScenes,
  draftScenes,
  onDraftChange,
  onDetailsChange,
  onBack,
  onContinue,
}: {
  details: StoryDetails
  characters: Character[]
  savedScenes: Project['scenes']
  draftScenes: StoryDraftScene[]
  onDraftChange: (scenes: StoryDraftScene[]) => void
  onDetailsChange: (details: StoryDetails) => void
  onBack: () => void
  onContinue: () => void
}) {
  const [manualScript, setManualScript] = useState('')
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState('')
  const targetWords = details.durationMinutes * 130
  const currentWords = useMemo(() => draftScenes.reduce((total, scene) => total + wordsIn(scene.narration), 0), [draftScenes])
  const estimatedMinutes = currentWords / 130
  const canContinue = draftScenes.length > 0
    && draftScenes.every((scene) => scene.narration.trim() && scene.visualCue.trim() && scene.staging.length > 0)

  const generate = async () => {
    setGenerating(true)
    setError('')
    try {
      const response = await fetch('/api/generate-script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: details.title,
          description: details.description,
          durationMinutes: details.durationMinutes,
          language: details.language,
          voice: details.voice,
          characters: characters.map(({ name, notes }) => ({ name, notes })),
        }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || `Script generation failed (${response.status}).`)
      if (!Array.isArray(data.scenes) || !data.scenes.length) throw new Error('The generated script did not contain any scenes. Please retry or write one manually.')

      const nextDetails = { ...details, title: data.title || details.title, description: data.description || details.description }
      onDetailsChange(nextDetails)
      const nextScenes: StoryDraftScene[] = data.scenes.map((scene: {
        title?: string
        narration?: string
        visualCue?: string
        staging?: { character?: string; action?: string; position?: StagePosition; scale?: number; entrance?: StageEntrance; exit?: StageExit }[]
      }) => {
        const staging = (scene.staging ?? []).flatMap((cue) => {
          const character = characters.find((candidate) => candidate.name.trim().toLocaleLowerCase() === cue.character?.trim().toLocaleLowerCase())
          if (!character) return []
          return [{
            characterId: character.id,
            action: cue.action || scene.visualCue || '',
            position: positions.includes(cue.position as StagePosition) ? cue.position as StagePosition : 'center',
            scale: typeof cue.scale === 'number' ? Math.min(1.25, Math.max(0.55, cue.scale)) : 1,
            entrance: entrances.includes(cue.entrance as StageEntrance) ? cue.entrance as StageEntrance : 'fade',
            exit: exits.includes(cue.exit as StageExit) ? cue.exit as StageExit : 'fade',
          }]
        })
        const visualCue = String(scene.visualCue || '').trim()
        return {
          id: uid(),
          title: String(scene.title || '').trim(),
          narration: String(scene.narration || '').trim(),
          visualCue,
          staging: staging.length ? staging : defaultStaging([characters[0].id], visualCue),
        }
      })
      onDraftChange(nextScenes)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Script generation failed. Your manual script is still available.')
    } finally {
      setGenerating(false)
    }
  }

  const useManualScript = () => {
    const parts = splitManualScript(manualScript, targetWords)
    if (!parts.length) {
      setError('Write some narration first, then choose Use this script.')
      return
    }
    if (parts.length > 30) {
      setError('This script creates more than 30 scenes. Add paragraph breaks or shorten the script before using it.')
      return
    }
    const firstCharacter = characters[0]
    onDraftChange(parts.map((narration, index) => {
      const visualCue = `Show ${firstCharacter.name} reacting to this moment.`
      return {
        id: uid(),
        title: `Scene ${index + 1}`,
        narration,
        visualCue,
        staging: defaultStaging([firstCharacter.id], visualCue),
      }
    }))
    setError('')
  }

  const updateScene = (id: string, patch: Partial<StoryDraftScene>) => {
    onDraftChange(draftScenes.map((scene) => scene.id === id ? { ...scene, ...patch } : scene))
  }

  const setVisualCue = (scene: StoryDraftScene, visualCue: string) => {
    updateScene(scene.id, {
      visualCue,
      staging: scene.staging.map((stage) => ({ ...stage, action: visualCue })),
    })
  }

  const toggleCharacter = (scene: StoryDraftScene, characterId: string) => {
    const existing = scene.staging.map((stage) => stage.characterId)
    const nextIds = existing.includes(characterId)
      ? existing.filter((id) => id !== characterId)
      : [...existing, characterId]
    const nextStaging = defaultStaging(nextIds, scene.visualCue).map((stage) => {
      const previous = scene.staging.find((item) => item.characterId === stage.characterId)
      return previous ? { ...stage, ...previous, position: stage.position } : stage
    })
    updateScene(scene.id, { staging: nextStaging })
  }

  const updateStage = (scene: StoryDraftScene, characterId: string, patch: Partial<CharacterStage>) => {
    updateScene(scene.id, {
      staging: scene.staging.map((stage) => stage.characterId === characterId ? { ...stage, ...patch } : stage),
    })
  }

  const restoreSavedScript = () => {
    const storyScenes = savedScenes.filter((scene) => scene.type === 'story').map(sceneFromSaved)
    if (storyScenes.length) onDraftChange(storyScenes)
  }

  return (
    <section aria-labelledby="script-review-heading" className="flex flex-col gap-6 rounded-2xl border bg-card p-5 shadow-sm md:p-8">
      <div className="flex flex-col gap-2">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-marker">Shape the story</p>
        <h2 id="script-review-heading" className="text-balance text-2xl font-semibold tracking-tight md:text-3xl">Write, generate, then review</h2>
        <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">The script is split into scenes with editable narration, visual cues, and character staging. No character images are sent to Gemini.</p>
      </div>

      <div className="flex flex-col gap-4 rounded-xl border bg-background p-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold">Optional free-tier Gemini draft</p>
          <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground">Uses Gemini 3.8 Flash only. Google says free-tier content may be used to improve its products. Quota errors never switch to a paid model.</p>
        </div>
        <Button type="button" onClick={generate} disabled={generating}>
          {generating ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
          {generating ? 'Writing scenes…' : 'Generate script'}
        </Button>
      </div>

      {error && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm leading-relaxed text-destructive">{error}</p>}

      <div className="flex flex-col gap-3">
        <Field label="Or write the narration yourself" htmlFor="manual-story-script" hint="Separate paragraphs or thoughts with blank lines. We will split longer passages into scenes, then you can edit each one below.">
          <Textarea id="manual-story-script" value={manualScript} rows={5} maxLength={30000} placeholder="Milo had always wondered what was behind the old garden wall.\n\nOne rainy afternoon, a tiny blue door appeared between the ivy…" onChange={(event) => setManualScript(event.target.value)} />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-muted-foreground">Target: about {targetWords.toLocaleString()} words · current draft: {currentWords.toLocaleString()} words</p>
          <Button type="button" variant="outline" onClick={useManualScript} disabled={!manualScript.trim()}>Use this script</Button>
        </div>
      </div>

      {draftScenes.length > 0 && (
        <div className="flex flex-col gap-4 border-t pt-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold">Scene-by-scene review</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">Estimated narration runtime: {estimatedMinutes.toFixed(1)} min · target: {details.durationMinutes} min</p>
            </div>
            {savedScenes.some((scene) => scene.type === 'story') && (
              <Button type="button" size="sm" variant="outline" onClick={restoreSavedScript}>Restore saved story</Button>
            )}
          </div>
          {Math.abs(estimatedMinutes - details.durationMinutes) > Math.max(0.5, details.durationMinutes * 0.2) && (
            <p className="rounded-lg bg-muted px-3 py-2 text-xs leading-relaxed text-muted-foreground">The current narration is outside the selected runtime. Rendering uses the words you have written, so adjust the script if you want to get closer to the target.</p>
          )}

          {draftScenes.map((scene, index) => (
            <article key={scene.id} className="flex flex-col gap-4 rounded-xl border bg-background p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Scene {index + 1}</p>
                  <p className="text-sm font-semibold">{scene.title || 'Untitled scene'}</p>
                </div>
                <Button type="button" variant="ghost" size="icon-sm" aria-label={`Remove scene ${index + 1}`} onClick={() => onDraftChange(draftScenes.filter((item) => item.id !== scene.id))}>
                  <Trash2 aria-hidden />
                </Button>
              </div>

              <Field label="Scene heading" htmlFor={`scene-title-${scene.id}`}>
                <Input id={`scene-title-${scene.id}`} maxLength={60} value={scene.title} onChange={(event) => updateScene(scene.id, { title: event.target.value })} />
              </Field>
              <Field label="Narration" htmlFor={`scene-narration-${scene.id}`}>
                <Textarea id={`scene-narration-${scene.id}`} rows={5} maxLength={6000} value={scene.narration} onChange={(event) => updateScene(scene.id, { narration: event.target.value })} />
              </Field>
              <Field label="Visual cue" htmlFor={`scene-cue-${scene.id}`} hint="Describe what the characters do. The renderer adds gentle 2D movement to the uploaded art.">
                <Textarea id={`scene-cue-${scene.id}`} rows={2} maxLength={500} value={scene.visualCue} onChange={(event) => setVisualCue(scene, event.target.value)} />
              </Field>

              <fieldset className="flex flex-col gap-2">
                <legend className="text-sm font-medium">Characters in this scene</legend>
                <div className="flex flex-wrap gap-2">
                  {characters.map((character) => {
                    const selected = scene.staging.some((stage) => stage.characterId === character.id)
                    return (
                      <button
                        key={character.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleCharacter(scene, character.id)}
                        className={`rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${selected ? 'border-primary bg-primary text-primary-foreground' : 'bg-card text-foreground hover:bg-muted'}`}
                      >
                        {character.name}
                      </button>
                    )
                  })}
                </div>
              </fieldset>

              {scene.staging.length > 0 && (
                <details className="rounded-lg border px-3 py-2">
                  <summary className="cursor-pointer text-sm font-medium">Fine-tune character movement</summary>
                  <div className="mt-4 flex flex-col gap-4">
                    {scene.staging.map((stage) => {
                      const character = characters.find((candidate) => candidate.id === stage.characterId)
                      if (!character) return null
                      return (
                        <div key={stage.characterId} className="grid gap-3 rounded-lg bg-muted/60 p-3 sm:grid-cols-3">
                          <p className="text-sm font-medium sm:col-span-3">{character.name} · {stage.action || 'No action cue'}</p>
                          <SelectField label="Position" value={stage.position} onChange={(position) => updateStage(scene, stage.characterId, { position })} options={positions.map((position) => ({ value: position, label: position[0].toUpperCase() + position.slice(1) }))} />
                          <SelectField label="Entrance" value={stage.entrance} onChange={(entrance) => updateStage(scene, stage.characterId, { entrance })} options={entrances.map((entrance) => ({ value: entrance, label: entrance.replace('-', ' ') }))} />
                          <SelectField label="Exit" value={stage.exit} onChange={(exit) => updateStage(scene, stage.characterId, { exit })} options={exits.map((exit) => ({ value: exit, label: exit === 'none' ? 'Stay on screen' : exit.replace('-', ' ') }))} />
                        </div>
                      )
                    })}
                  </div>
                </details>
              )}
            </article>
          ))}

          <Button type="button" variant="outline" className="self-start" onClick={() => {
            const visualCue = `Show ${characters[0].name} in the next moment.`
            onDraftChange([...draftScenes, {
              id: uid(),
              title: `Scene ${draftScenes.length + 1}`,
              narration: '',
              visualCue,
              staging: defaultStaging([characters[0].id], visualCue),
            }])
          }}>Add scene</Button>
        </div>
      )}

      <div className="flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
        <Button type="button" variant="outline" onClick={onBack}>Back to characters</Button>
        <Button type="button" size="lg" onClick={onContinue} disabled={!canContinue}>Continue to render <span aria-hidden>→</span></Button>
      </div>
    </section>
  )
}
