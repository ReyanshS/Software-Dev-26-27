import { useMemo, useState } from 'react'
import type { Phrase } from '../../shared/types'
import { api } from '../api'
import { useLoader } from '../hooks'
import { Icon } from '../icons'
import { useApp } from '../state'
import { Button, Card, Empty, PageHead, Pill } from '../ui'

const SOURCE_LABEL: Record<string, string> = {
  daily: 'Word of the day',
  scene: 'From a scene',
  room: 'From a room',
  manual: 'Added by you',
}

export function PhrasesPage() {
  const { toast, speak, speaking } = useApp()
  const { data, setData, loading, error, reload } = useLoader<{
    phrases: Phrase[]
  }>('/api/phrases')
  const [query, setQuery] = useState('')
  const [source, setSource] = useState<'all' | 'daily' | 'scene' | 'manual'>(
    'all',
  )

  const phrases = data?.phrases ?? []
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return phrases.filter((phrase) => {
      if (source !== 'all' && phrase.source !== source) return false
      if (!needle) return true
      return `${phrase.text} ${phrase.translation}`
        .toLowerCase()
        .includes(needle)
    })
  }, [phrases, query, source])

  async function remove(id: string) {
    try {
      await api(`/api/phrases/${id}`, { method: 'DELETE' })
      setData((current) =>
        current
          ? { phrases: current.phrases.filter((phrase) => phrase.id !== id) }
          : current,
      )
      toast('Removed from the phrasebook.', 'warm')
    } catch (caught) {
      toast(
        caught instanceof Error ? caught.message : 'Couldn’t remove that.',
        'bad',
      )
    }
  }

  return (
    <div className="page">
      <PageHead
        eyebrow="Phrasebook"
        title="Your saved phrases."
        sub="Words and lines you’ve saved. Hear any of them again."
      />

      <div className="book-toolbar">
        <label className="search-field">
          <Icon name="search" size={16} />
          <span className="sr-only">Search phrases</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search your phrases"
            type="search"
          />
        </label>
        <div className="filter-row" role="group" aria-label="Filter phrase source">
          {(
            [
              ['all', 'All'],
              ['daily', 'Daily'],
              ['scene', 'Scenes'],
              ['manual', 'Mine'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`filter-chip${source === id ? ' is-on' : ''}`}
              onClick={() => setSource(id)}
              aria-pressed={source === id}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading && !data ? (
        <div className="phrase-grid">
          {[0, 1, 2, 3].map((index) => (
            <Card key={index}>
              <div className="skeleton">
                <span className="skeleton-line" style={{ width: '80%' }} />
                <span className="skeleton-line" style={{ width: '55%' }} />
              </div>
            </Card>
          ))}
        </div>
      ) : error && !data ? (
        <Card>
          <p className="muted">{error}</p>
          <Button onClick={() => void reload()}>Try again</Button>
        </Card>
      ) : filtered.length ? (
        <ul className="phrase-grid">
          {filtered.map((phrase) => (
            <li key={phrase.id} className="phrase-card">
              <div className="phrase-head">
                <Pill tone={phrase.source === 'daily' ? 'clay' : 'soft'}>
                  {SOURCE_LABEL[phrase.source] ?? 'Kept'}
                </Pill>
                <span className="phrase-date">
                  {new Date(phrase.createdAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </div>
              <p className="phrase-text">{phrase.text}</p>
              <p className="phrase-translation">{phrase.translation}</p>
              <div className="phrase-actions">
                <Button
                  variant="quiet"
                  size="sm"
                  onClick={() => speak(phrase.text, phrase.lang)}
                >
                  <Icon name="volume" size={15} />
                  {speaking === phrase.text ? 'Speaking…' : 'Hear it'}
                </Button>
                <Button
                  variant="quiet"
                  size="sm"
                  onClick={() => void remove(phrase.id)}
                  aria-label={`Remove ${phrase.text}`}
                >
                  <Icon name="trash" size={15} />
                  Remove
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Card>
          <Empty
            icon="bookmark"
            title={phrases.length ? 'Nothing matches that.' : 'No phrases yet.'}
            body={
              phrases.length
                ? 'Try another word, or clear the filters.'
                : 'Save a line from a scene, or save the daily word from Today.'
            }
          />
        </Card>
      )}
    </div>
  )
}
