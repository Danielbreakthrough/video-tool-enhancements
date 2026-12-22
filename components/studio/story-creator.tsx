'use client'

import { useState } from 'react'
import { Clapperboard, PenLine } from 'lucide-react'
import { Button } from '@/components/ui/button'
import type { Studio } from '@/hooks/use-studio'
import type { Connection } from '@/lib/studio-api'
import { newScene, type Project } from '@/lib/studio-types'
import { RenderPanel } from './render-panel'
import { StoryCharacterSetup } from './story-character-setup'
import { StoryProjectDetails, type StoryDetails } from './story-project-details'
import { StoryScriptReview, type StoryDraftScene } from './story-script-review'

const steps = ['Idea', 'Characters', 'Script', 'Render'] as const

function savedStoryDraft(project: Project): StoryDraftScene[] {
  if (!project.storyMode) return []
  return project.scenes.filter((scene) => scene.type === 'story').map((scene) => ({
    id: scene.id,
    title: scene.title || '',
    narration: scene.say || scene.text || '',
    visualCue: scene.visualCue || '',
    staging: scene.staging || [],
  }))
}

export function StoryCreator({
  studio,
  connection,
  onNeedConnection,
  onOpenEditor,
}: {
  studio: Studio
  connection: Connection
  onNeedConnection: () => void
  onOpenEditor: () => void
}) {
  const { project, assets } = studio
  const [step, setStep] = useState<0 | 1 | 2 | 3>(() => project.storyMode ? 3 : 0)
  const [details, setDetails] = useState<StoryDetails>(() => ({
    title: project.storyMode ? project.banner : '',
    description: project.description || '',
    durationMinutes: project.durationMinutes || 5,
    language: project.language || 'English (US)',
    voice: project.voice || 'en-US-GuyNeural',
  }))
  const [draftScenes, setDraftScenes] = useState<StoryDraftScene[]>(() => savedStoryDraft(project))
  const [stepError, setStepError] = useState('')

  const updateDetails = (next: StoryDetails) => {
    setDetails(next)
    studio.update({
      banner: next.title,
      description: next.description,
      durationMinutes: next.durationMinutes,
      language: next.language,
      voice: next.voice,
    })
  }

  const updateCharacters = (characters: Project['characters']) => {
    studio.update({ characters })
    setStepError('')
  }

  const continueToCharacters = () => {
    if (!details.title.trim() || !details.description.trim()) {
      setStepError('Add a working title and a short story idea before continuing.')
      return
    }
    updateDetails(details)
    setStepError('')
    setStep(1)
  }

  const continueToScript = () => {
    const validCharacters = project.characters.length >= 1
      && project.characters.length <= 3
      && project.characters.every((character) => character.name.trim() && assets.characters[character.id])
    if (!validCharacters) {
      setStepError('Add one to three named characters, each with a PNG, JPEG, or WebP image.')
      return
    }
    setStepError('')
    setStep(2)
  }

  const continueToRender = () => {
    const characterIds = new Set(project.characters.map((character) => character.id))
    const validDrafts = draftScenes.map((scene) => ({
      ...scene,
      staging: scene.staging.filter((stage) => characterIds.has(stage.characterId)),
    }))
    if (!validDrafts.length || !validDrafts.every((scene) => scene.narration.trim() && scene.visualCue.trim() && scene.staging.length > 0)) {
      setStepError('Each scene needs narration, a visual cue, and at least one current character.')
      return
    }

    const scenes = validDrafts.map((scene, index) => newScene('story', {
      id: scene.id,
      title: scene.title,
      text: scene.narration,
      say: scene.narration,
      visualCue: scene.visualCue,
      staging: scene.staging,
      thumbnail: index === 0,
    }))

    studio.replaceProject({
      ...project,
      storyMode: true,
      description: details.description,
      durationMinutes: details.durationMinutes,
      language: details.language,
      characters: project.characters,
      banner: details.title,
      voice: details.voice,
      captions: true,
      mode: 'together',
      hand: false,
      noVoice: false,
      scenes,
    }, true)
    setStepError('')
    setStep(3)
  }

  return (
    <div className="min-h-dvh bg-background">
      <header className="border-b bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 md:px-8">
          <div className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl bg-primary-foreground text-primary">
              <Clapperboard className="size-5" aria-hidden />
            </span>
            <div>
              <h1 className="text-lg font-semibold tracking-tight">Cartoon Story Studio</h1>
              <p className="text-xs text-primary-foreground/70">Your characters, in motion</p>
            </div>
          </div>
          <Button type="button" variant="secondary" onClick={onOpenEditor}>
            <PenLine data-icon="inline-start" aria-hidden />
            Open whiteboard editor
          </Button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 md:gap-8 md:px-8 md:py-10">
        <div className="flex flex-col gap-3">
          <p className="text-sm leading-relaxed text-muted-foreground">Create an original, character-led video. Review the words and staging first; the renderer animates your uploaded art as 2D sprites.</p>
          <nav aria-label="Story creation steps">
            <ol className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {steps.map((label, index) => {
                const complete = index < step
                const active = index === step
                return (
                  <li key={label}>
                    <button
                      type="button"
                      aria-current={active ? 'step' : undefined}
                      onClick={() => {
                        if (index <= step) setStep(index as 0 | 1 | 2 | 3)
                      }}
                      disabled={index > step}
                      className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${active ? 'border-primary bg-primary text-primary-foreground' : complete ? 'border-primary/30 bg-card text-foreground' : 'bg-card text-muted-foreground'}`}
                    >
                      <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${active ? 'border-primary-foreground/40' : 'border-current/30'}`}>{index + 1}</span>
                      {label}
                    </button>
                  </li>
                )
              })}
            </ol>
          </nav>
        </div>

        {stepError && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">{stepError}</p>}

        {step === 0 && <StoryProjectDetails value={details} onChange={updateDetails} onContinue={continueToCharacters} />}
        {step === 1 && (
          <StoryCharacterSetup
            characters={project.characters ?? []}
            assets={assets}
            onCharactersChange={updateCharacters}
            onImageChange={studio.setCharacterImage}
            onBack={() => setStep(0)}
            onContinue={continueToScript}
          />
        )}
        {step === 2 && (
          <StoryScriptReview
            details={details}
            characters={project.characters ?? []}
            savedScenes={project.scenes}
            draftScenes={draftScenes}
            onDraftChange={setDraftScenes}
            onDetailsChange={updateDetails}
            onBack={() => setStep(1)}
            onContinue={continueToRender}
          />
        )}
        {step === 3 && (
          <div className="flex flex-col gap-5">
            <section className="flex flex-col gap-3 rounded-2xl border bg-card p-5 md:flex-row md:items-center md:justify-between md:p-6">
              <div className="flex flex-col gap-1">
                <h2 className="text-xl font-semibold tracking-tight">{project.banner || 'Your cartoon story'}</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">{project.scenes.length} scenes · {project.characters.length} characters · target {project.durationMinutes} minutes · subtitles on</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" onClick={() => setStep(2)}>Back to script</Button>
                <Button type="button" variant="outline" onClick={onOpenEditor}>Open whiteboard editor</Button>
              </div>
            </section>
            <p className="rounded-lg border bg-muted px-4 py-3 text-sm leading-relaxed text-muted-foreground">Long renders can take a while. The current renderer processes one job at a time and stops jobs after 45 minutes; a 30-minute target is an estimate, not a real-time promise.</p>
            <RenderPanel studio={studio} connection={connection} onNeedConnection={onNeedConnection} />
          </div>
        )}
      </main>
    </div>
  )
}
