import { useCallback, useEffect, useState } from 'react'
import axios from 'axios'
import './App.css'

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api/releases'
const CATEGORIES = [
  'Pre-Deploy',
  'Database',
  'Post-Deploy Verification',
  'Rollback Plan',
]
const EMPTY_ITEM = { title: '', category: CATEGORIES[0], isCritical: false }

function getErrorMessage(error) {
  return error.response?.data?.message || error.message || 'Something went wrong.'
}

function normalizeRelease(release) {
  return {
    ...release,
    checklist: (release.checklist || []).map((item) => ({
      ...item,
      category: CATEGORIES.includes(item.category) ? item.category : CATEGORIES[0],
    })),
  }
}

function getReadiness(release) {
  const checklist = release.checklist || []
  if (!checklist.length) return 0
  return Math.round(
    (checklist.filter((item) => item.checked).length / checklist.length) * 100,
  )
}

function App() {
  const [releases, setReleases] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [formError, setFormError] = useState('')
  const [busyRelease, setBusyRelease] = useState('')
  const [saving, setSaving] = useState(false)
  const [statusFilter, setStatusFilter] = useState('')
  const [environmentFilter, setEnvironmentFilter] = useState('')
  const [environments, setEnvironments] = useState([])
  const [form, setForm] = useState({ title: '', version: '', environment: '' })
  const [items, setItems] = useState([{ ...EMPTY_ITEM }])

  const fetchReleases = useCallback(async () => {
    try {
      const params = {}
      if (statusFilter) params.status = statusFilter
      if (environmentFilter) params.environment = environmentFilter
      const { data } = await axios.get(API_URL, { params })
      setReleases(data.map(normalizeRelease))
      setEnvironments((current) => [
        ...new Set([
          ...current,
          ...data.map((release) => release.environment).filter(Boolean),
        ]),
      ])
    } catch (error) {
      setLoadError(getErrorMessage(error))
    } finally {
      setLoading(false)
    }
  }, [environmentFilter, statusFilter])

  useEffect(() => {
    Promise.resolve().then(fetchReleases)
  }, [fetchReleases])

  function loadReleases() {
    setLoading(true)
    setLoadError('')
    fetchReleases()
  }

  function updateForm(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function updateItem(index, field, value) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    )
  }

  async function createRelease(event) {
    event.preventDefault()
    setFormError('')
    setSaving(true)
    try {
      const { data } = await axios.post(API_URL, {
        name: form.title.trim(),
        version: form.version.trim(),
        environment: form.environment.trim(),
        checklist: items
          .filter((item) => item.title.trim())
          .map((item) => ({
            title: item.title.trim(),
            category: item.category,
            isCritical: item.isCritical,
            checked: false,
          })),
      })
      setReleases((current) => [normalizeRelease(data), ...current])
      if (data.environment) {
        setEnvironments((current) => [...new Set([...current, data.environment])])
      }
      setForm({ title: '', version: '', environment: '' })
      setItems([{ ...EMPTY_ITEM }])
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  async function updateRelease(release, updates) {
    setBusyRelease(release._id)
    setLoadError('')
    try {
      const { data } = await axios.patch(`${API_URL}/${release._id}`, updates)
      setReleases((current) =>
        current.map((item) => (item._id === release._id ? normalizeRelease(data) : item)),
      )
    } catch (error) {
      setLoadError(getErrorMessage(error))
    } finally {
      setBusyRelease('')
    }
  }

  async function toggleChecklistItem(release, itemId, checked) {
    const checklist = (release.checklist || []).map((item) =>
      item._id === itemId ? { ...item, checked } : item,
    )
    await updateRelease(release, { checklist })
  }

  async function deployRelease(release) {
    setBusyRelease(release._id)
    setLoadError('')
    try {
      const { data } = await axios.patch(`${API_URL}/${release._id}`, {
        status: 'deployed',
      })
      setReleases((current) =>
        current.map((item) => (item._id === release._id ? normalizeRelease(data) : item)),
      )
    } catch (error) {
      setLoadError(getErrorMessage(error))
    } finally {
      setBusyRelease('')
    }
  }

  async function rollbackRelease(release) {
    const rollbackReason = window.prompt('Optional rollback reason:')
    if (rollbackReason === null) return

    setBusyRelease(release._id)
    setLoadError('')
    try {
      const { data } = await axios.patch(`${API_URL}/${release._id}`, {
        status: 'rolled_back',
        rollbackReason: rollbackReason.trim(),
      })
      setReleases((current) =>
        current.map((item) =>
          item._id === release._id ? normalizeRelease(data) : item,
        ),
      )
    } catch (error) {
      setLoadError(getErrorMessage(error))
    } finally {
      setBusyRelease('')
    }
  }

  async function deleteRelease(release) {
    if (!window.confirm(`Delete release "${release.name}"? This cannot be undone.`)) {
      return
    }
    setBusyRelease(release._id)
    setLoadError('')
    try {
      await axios.delete(`${API_URL}/${release._id}`)
      setReleases((current) => current.filter((item) => item._id !== release._id))
    } catch (error) {
      setLoadError(getErrorMessage(error))
    } finally {
      setBusyRelease('')
    }
  }

  const deployedCount = releases.filter((release) => release.status === 'deployed').length
  const averageReadiness = releases.length
    ? Math.round(releases.reduce((sum, release) => sum + getReadiness(release), 0) / releases.length)
    : 0

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="DeployGate home">
          <span className="brand-mark">D</span>
          <span>deploy<span className="brand-light">gate</span></span>
        </a>
        <div className="topbar-right">
          <span className="system-status"><i /> All systems operational</span>
          <span className="avatar">DG</span>
        </div>
      </header>

      <section className="page-heading">
        <div>
          <div className="eyebrow"><span /> RELEASE OPERATIONS</div>
          <h1>Release readiness</h1>
          <p className="page-subtitle">Plan, validate, and ship with confidence.</p>
        </div>
        <button className="button button-secondary refresh-button" onClick={loadReleases} disabled={loading}>
          <span aria-hidden="true">↻</span> Refresh
        </button>
      </section>

      <section className="overview-grid" aria-label="Release overview">
        <article className="metric-card">
          <span className="metric-icon purple">◈</span>
          <div><p>Active releases</p><strong>{releases.length - deployedCount}</strong></div>
          <span className="metric-note">in pipeline</span>
        </article>
        <article className="metric-card">
          <span className="metric-icon green">✓</span>
          <div><p>Successfully deployed</p><strong>{deployedCount}</strong></div>
          <span className="metric-note">all time</span>
        </article>
        <article className="metric-card">
          <span className="metric-icon blue">◷</span>
          <div><p>Average readiness</p><strong>{averageReadiness}<small>%</small></strong></div>
          <span className="metric-note">across releases</span>
        </article>
      </section>

      <section className="workspace">
        <aside className="create-panel">
          <div className="section-title">
            <span className="title-icon">＋</span>
            <div><h2>New release</h2><p>Set up your next deployment</p></div>
          </div>
          <form onSubmit={createRelease}>
            <label className="field-label" htmlFor="release-title">Release title</label>
            <input id="release-title" required value={form.title} onChange={(event) => updateForm('title', event.target.value)} placeholder="e.g. Customer portal" />

            <div className="form-row">
              <div>
                <label className="field-label" htmlFor="release-version">Version</label>
                <input id="release-version" required value={form.version} onChange={(event) => updateForm('version', event.target.value)} placeholder="2.4.0" />
              </div>
              <div>
                <label className="field-label" htmlFor="release-environment">Environment</label>
                <select id="release-environment" value={form.environment} onChange={(event) => updateForm('environment', event.target.value)}>
                  <option value="">Select environment</option>
                  <option value="Development">Development</option>
                  <option value="Staging">Staging</option>
                  <option value="Production">Production</option>
                </select>
              </div>
            </div>

            <div className="checklist-heading">
              <label className="field-label">Readiness checklist</label>
              <span>{items.length} {items.length === 1 ? 'item' : 'items'}</span>
            </div>
            <div className="builder-list">
              {items.map((item, index) => (
                <div className="builder-item" key={index}>
                  <input aria-label={`Checklist item ${index + 1} label`} value={item.title} onChange={(event) => updateItem(index, 'title', event.target.value)} placeholder="Checklist item label" />
                  <div className="builder-item-bottom">
                    <select aria-label={`Checklist item ${index + 1} category`} value={item.category} onChange={(event) => updateItem(index, 'category', event.target.value)}>
                      {CATEGORIES.map((category) => <option key={category}>{category}</option>)}
                    </select>
                    <label className="critical-toggle">
                      <input type="checkbox" checked={item.isCritical} onChange={(event) => updateItem(index, 'isCritical', event.target.checked)} />
                      Critical
                    </label>
                    {items.length > 1 && <button className="icon-button remove-item" type="button" aria-label="Remove checklist item" onClick={() => setItems((current) => current.filter((_, itemIndex) => itemIndex !== index))}>×</button>}
                  </div>
                </div>
              ))}
            </div>
            <button type="button" className="add-item" onClick={() => setItems((current) => [...current, { ...EMPTY_ITEM }])}>＋ Add checklist item</button>
            {formError && <p className="inline-error" role="alert">{formError}</p>}
            <button className="button button-primary submit-button" type="submit" disabled={saving}>
              {saving ? <><span className="spinner" /> Creating…</> : 'Create release'}
              {!saving && <span aria-hidden="true">→</span>}
            </button>
          </form>
        </aside>

        <section className="release-section">
          <div className="release-heading">
            <div><div className="heading-with-count"><h2>Releases</h2><span className="count-pill">{releases.length}</span></div><p>Track progress and readiness across your pipeline</p></div>
            <span className="live-indicator"><i /> LIVE</span>
          </div>
          <div className="release-filters">
            <label>
              <span>Status</span>
              <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="">All statuses</option>
                <option value="planned">Planned</option>
                <option value="deployed">Deployed</option>
                <option value="rolled_back">Rolled Back</option>
              </select>
            </label>
            <label>
              <span>Environment</span>
              <select value={environmentFilter} onChange={(event) => setEnvironmentFilter(event.target.value)}>
                <option value="">All environments</option>
                {environments.map((environment) => <option key={environment}>{environment}</option>)}
              </select>
            </label>
            {(statusFilter || environmentFilter) && <button className="clear-filters" onClick={() => { setStatusFilter(''); setEnvironmentFilter('') }}>Clear filters</button>}
          </div>
          {loadError && <div className="error-banner" role="alert"><span>!</span><p>{loadError}</p><button aria-label="Dismiss error" onClick={() => setLoadError('')}>×</button></div>}
          {loading ? (
            <div className="state-card"><span className="spinner large-spinner" /> Loading releases…</div>
          ) : releases.length === 0 ? (
            <div className="state-card empty-state"><span className="empty-icon">◈</span><h3>No releases yet</h3><p>Create a release to start tracking deployment readiness.</p></div>
          ) : (
            <div className="release-list">
              {releases.map((release) => {
                const checklist = release.checklist || []
                const readiness = getReadiness(release)
                const busy = busyRelease === release._id
                return (
                  <article className="release-card" key={release._id}>
                    <div className="release-card-top">
                      <div className="release-identity">
                        <span className="release-glyph">{release.name.slice(0, 1).toUpperCase()}</span>
                        <div><h3>{release.name}</h3><p><span className="version-tag">v{release.version}</span>{release.environment && <><span className="meta-separator">·</span><span>{release.environment}</span></>}</p></div>
                      </div>
                      <span className={`status-badge status-${(release.status || 'planned').replace('_', '-')}`}><i />{release.status === 'rolled_back' ? 'Rolled Back' : (release.status || 'planned').replace('_', ' ')}</span>
                    </div>
                    <div className="readiness-block">
                      <div className="readiness-label"><span>Readiness</span><strong>{readiness}%</strong></div>
                      <div className="progress-track"><span className={readiness === 100 ? 'progress-complete' : ''} style={{ width: `${readiness}%` }} /></div>
                      <p>{checklist.filter((item) => item.checked).length} of {checklist.length} checks complete</p>
                    </div>
                    {checklist.length > 0 ? (
                      <div className="checklist-groups">
                        {CATEGORIES.map((category) => {
                          const group = checklist.filter((item) => item.category === category)
                          if (!group.length) return null
                          return (
                            <div className="checklist-group" key={category}>
                              <h4>{category}</h4>
                              {group.map((item) => (
                                <label className={`check-row ${item.checked ? 'is-checked' : ''}`} key={item._id || item.title}>
                                  <input type="checkbox" checked={Boolean(item.checked)} disabled={busy || release.status === 'deployed'} onChange={(event) => toggleChecklistItem(release, item._id, event.target.checked)} />
                                  <span className="custom-check" />
                                  <span className="check-title">{item.title}</span>
                                  {item.isCritical && <span className="critical-badge">CRITICAL</span>}
                                </label>
                              ))}
                            </div>
                          )
                        })}
                      </div>
                    ) : <p className="no-checks">No checklist items added.</p>}
                    <div className="release-card-footer">
                      <span className="critical-summary">{checklist.filter((item) => item.isCritical).length} critical checks</span>
                      <div className="card-actions">
                        <button className="button button-danger-ghost" onClick={() => deleteRelease(release)} disabled={busy}>{busy ? 'Working…' : 'Delete'}</button>
                        {release.status !== 'deployed' && <button className="button button-deploy" onClick={() => deployRelease(release)} disabled={busy}>{busy ? <><span className="spinner" /> Updating…</> : <>Mark as deployed <span aria-hidden="true">↗</span></>}</button>}
                        {release.status === 'deployed' && <button className="button button-rollback" onClick={() => rollbackRelease(release)} disabled={busy}>{busy ? 'Rolling back…' : 'Rollback'}</button>}
                        {release.status === 'deployed' && <span className="deployed-label">✓ Deployed</span>}
                      </div>
                    </div>
                    {release.status === 'rolled_back' && release.rollbackReason && <p className="rollback-reason"><strong>Rollback reason</strong>{release.rollbackReason}</p>}
                  </article>
                )
              })}
            </div>
          )}
        </section>
      </section>
      <footer className="app-footer"><span>DeployGate <span className="footer-dot">·</span> Release operations</span><span>Built for confident shipping <span className="footer-spark">✦</span></span></footer>
    </main>
  )
}

export default App
