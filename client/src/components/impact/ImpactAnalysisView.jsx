import { useMemo, useState } from 'react'
import {
  Activity,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  AlertTriangle,
  Boxes,
  GitCommitHorizontal,
  Search,
  ShieldAlert,
} from 'lucide-react'
import {
  getRiskMeta,
  summarizeAllReports,
  summarizeReport,
} from '../../utils/formatters.js'
import { RiskBadge, TestCoverageBadge } from '../ui/Badge.jsx'
import { EmptyState, ErrorBanner } from '../ui/StateViews.jsx'
import { ImpactPathGraph } from './ImpactPathGraph.jsx'

export function ImpactAnalysisView({ impactAnalysis }) {
  const reports = useMemo(
    () => (Array.isArray(impactAnalysis) ? impactAnalysis : []),
    [impactAnalysis]
  )

  const sortedReports = useMemo(() => {
    return [...reports]
      .map((report) => ({
        ...report,
        _summary: summarizeReport(report),
      }))
      .sort((a, b) => {
        if (b._summary.totalImpacted !== a._summary.totalImpacted) {
          return b._summary.totalImpacted - a._summary.totalImpacted
        }
        if (b._summary.maxScore !== a._summary.maxScore) {
          return b._summary.maxScore - a._summary.maxScore
        }
        return String(a.changedService || '').localeCompare(
          String(b.changedService || '')
        )
      })
  }, [reports])

  const overall = useMemo(() => summarizeAllReports(reports), [reports])

  const [searchQuery, setSearchQuery] = useState('')
  const [activeServiceName, setActiveServiceName] = useState(
    () => sortedReports[0]?.changedService || ''
  )
  const [selectedAffectedService, setSelectedAffectedService] = useState(null)
  const [sortConfig, setSortConfig] = useState({
    key: 'score',
    direction: 'desc',
  })

  const filteredReports = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    if (!query) return sortedReports
    return sortedReports.filter((report) =>
      String(report.changedService || '').toLowerCase().includes(query)
    )
  }, [sortedReports, searchQuery])

  const activeReport = useMemo(() => {
    if (!sortedReports.length) return null
    return (
      sortedReports.find(
        (report) => report.changedService === activeServiceName
      ) || sortedReports[0]
    )
  }, [sortedReports, activeServiceName])

  const sortedImpacted = useMemo(() => {
    const list = Array.isArray(activeReport?.impactedServices)
      ? [...activeReport.impactedServices]
      : []

    list.sort((a, b) => {
      const dir = sortConfig.direction === 'asc' ? 1 : -1
      switch (sortConfig.key) {
        case 'service':
          return dir * String(a.service || '').localeCompare(String(b.service || ''))
        case 'depth':
          return dir * ((Number(a.depth) || 0) - (Number(b.depth) || 0))
        case 'fanIn':
          return (
            dir *
            ((Number(a?.risk?.factors?.fanIn) || 0) -
              (Number(b?.risk?.factors?.fanIn) || 0))
          )
        case 'hasTests':
          return (
            dir *
            ((a?.risk?.factors?.hasTests ? 1 : 0) -
              (b?.risk?.factors?.hasTests ? 1 : 0))
          )
        case 'score':
        default: {
          const scoreDiff =
            (Number(a?.risk?.score) || 0) - (Number(b?.risk?.score) || 0)
          if (scoreDiff !== 0) return dir * scoreDiff
          return String(a.service || '').localeCompare(String(b.service || ''))
        }
      }
    })

    return list
  }, [activeReport, sortConfig])

  const selectedAffectedItem = useMemo(() => {
    if (!selectedAffectedService) return null
    return (
      sortedImpacted.find((item) => item.service === selectedAffectedService) ||
      null
    )
  }, [sortedImpacted, selectedAffectedService])

  const toggleSort = (key) => {
    setSortConfig((current) =>
      current.key === key
        ? { key, direction: current.direction === 'asc' ? 'desc' : 'asc' }
        : { key, direction: key === 'service' ? 'asc' : 'desc' }
    )
  }

  const renderSortIcon = (key) => {
    if (sortConfig.key !== key) return null
    return sortConfig.direction === 'asc' ? (
      <ArrowUp size={12} />
    ) : (
      <ArrowDown size={12} />
    )
  }

  if (reports.length === 0) {
    return (
      <div className="card">
        <EmptyState
          icon={<Boxes size={20} />}
          title="No services were discovered in this repository"
          description="The scan completed, but static analysis returned an empty impactAnalysis array. The current backend discovers services from Docker Compose files (compose.yaml, docker-compose.yml, etc.) or a server/package.json + server/src/server.js layout."
        />
      </div>
    )
  }

  return (
    <div className="stack-lg">
      <div className="stats-grid" style={{ marginBottom: 0 }}>
        <div className="stat-card">
          <div className="stat-card-top">
            <span>Services Analyzed</span>
            <span className="stat-icon stat-icon-blue">
              <Boxes size={16} />
            </span>
          </div>
          <div className="stat-value">{overall.totalServices}</div>
          <div className="stat-hint">From Job.impactAnalysis</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-top">
            <span>With Downstream Impact</span>
            <span className="stat-icon stat-icon-cyan">
              <Activity size={16} />
            </span>
          </div>
          <div className="stat-value">{overall.servicesWithImpact}</div>
          <div className="stat-hint">Services that affect 1+ dependents</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-top">
            <span>Highest Risk Score</span>
            <span className="stat-icon stat-icon-amber">
              <AlertTriangle size={16} />
            </span>
          </div>
          <div className="stat-value" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span>{overall.maxScore}</span>
            {overall.servicesWithImpact > 0 ? (
              <RiskBadge level={overall.maxRiskLevel} />
            ) : null}
          </div>
          <div className="stat-hint">Heuristic score (current backend cap: 80)</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-top">
            <span>Untested Impact Hits</span>
            <span className="stat-icon stat-icon-red">
              <ShieldAlert size={16} />
            </span>
          </div>
          <div className="stat-value">{overall.untestedImpactedInstances}</div>
          <div className="stat-hint">Impacted rows with hasTests = false</div>
        </div>
      </div>

      <ErrorBanner variant="info">
        <div className="risk-formula-note">
          <strong>Data scope:</strong> The graph below visualizes exact reverse
          dependency paths returned in <code className="mono">Job.impactAnalysis</code>.
          Service types, edge types, endpoints, and full call-site collections are
          not exposed by the current REST API.
          {' '}
          <strong>Risk formula:</strong> heuristic score combining fan-in (up to
          40), propagation depth (up to 20, increasing with depth), critical flag
          (20; currently <code className="mono">false</code> on backend), and
          missing tests (20).
        </div>
      </ErrorBanner>

      <div className="impact-layout">
        <aside className="card service-selector-card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Changed Service</h2>
              <p className="card-subtitle">
                Select a service to view its blast radius
              </p>
            </div>
          </div>

          <div className="service-search-wrap">
            <Search size={14} className="service-search-icon" />
            <input
              type="search"
              className="form-input service-search-input"
              placeholder="Filter services..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              aria-label="Filter discovered services"
            />
          </div>

          <div className="service-list" role="listbox" aria-label="Discovered services">
            {filteredReports.length === 0 ? (
              <div className="state-box" style={{ padding: '24px 12px' }}>
                <p className="state-description">No services match your filter.</p>
              </div>
            ) : (
              filteredReports.map((report) => {
                const isSelected =
                  activeReport?.changedService === report.changedService
                const summary = report._summary

                return (
                  <button
                    key={report.changedService}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`service-item${isSelected ? ' selected' : ''}`}
                    onClick={() => {
                      setActiveServiceName(report.changedService)
                      setSelectedAffectedService(null)
                    }}
                  >
                    <div className="service-item-top">
                      <span className="service-item-name" title={report.changedService}>
                        {report.changedService}
                      </span>
                      {summary.hasImpacted ? (
                        <RiskBadge level={summary.maxRiskLevel} />
                      ) : (
                        <span className="badge badge-neutral">0 impacted</span>
                      )}
                    </div>
                    <div className="service-item-meta">
                      <span>
                        {summary.totalImpacted}{' '}
                        {summary.totalImpacted === 1 ? 'dependent' : 'dependents'}
                      </span>
                      {summary.hasImpacted ? (
                        <span className="mono">max {summary.maxScore}</span>
                      ) : null}
                    </div>
                  </button>
                )
              })
            )}
          </div>
        </aside>

        <div className="stack-lg" style={{ minWidth: 0 }}>
          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">
                  <GitCommitHorizontal size={16} />
                  <span>
                    Impact Path Graph ·{' '}
                    <code className="mono">{activeReport?.changedService}</code>
                  </span>
                </h2>
                <p className="card-subtitle">
                  {activeReport?.totalImpacted ?? 0}{' '}
                  {(activeReport?.totalImpacted ?? 0) === 1
                    ? 'service depends'
                    : 'services depend'}{' '}
                  on {activeReport?.changedService} directly or transitively
                </p>
              </div>
              {selectedAffectedService ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setSelectedAffectedService(null)}
                >
                  Clear highlight
                </button>
              ) : null}
            </div>

            <ImpactPathGraph
              report={activeReport}
              selectedService={selectedAffectedService}
              onSelectService={setSelectedAffectedService}
            />

            {selectedAffectedItem ? (
              <div className="detail-strip">
                <div className="stack-md" style={{ gap: 6 }}>
                  <div className="inline-flex-gap">
                    <strong className="mono">{selectedAffectedItem.service}</strong>
                    <RiskBadge
                      level={selectedAffectedItem.risk?.riskLevel}
                      score={selectedAffectedItem.risk?.score}
                    />
                    <TestCoverageBadge
                      hasTests={selectedAffectedItem.risk?.factors?.hasTests}
                    />
                  </div>
                  <div className="path-chain">
                    {(selectedAffectedItem.path || []).map((step, idx) => (
                      <span
                        key={`${step}-${idx}`}
                        className="inline-flex-gap"
                        style={{ gap: 5 }}
                      >
                        {idx > 0 ? (
                          <ArrowRight size={12} className="path-arrow" />
                        ) : null}
                        <span
                          className={`path-node${idx === 0 ? ' origin' : ''}`}
                        >
                          {step}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
                <div className="detail-strip-metrics">
                  <span>
                    Depth: <strong>{selectedAffectedItem.depth}</strong>
                  </span>
                  <span>
                    Fan-in:{' '}
                    <strong>{selectedAffectedItem.risk?.factors?.fanIn ?? 0}</strong>
                  </span>
                  <span>
                    Critical:{' '}
                    <strong>
                      {selectedAffectedItem.risk?.factors?.isCritical ? 'Yes' : 'No'}
                    </strong>
                  </span>
                </div>
              </div>
            ) : null}
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">Impacted Services</h2>
                <p className="card-subtitle">
                  Direct and transitive dependents when{' '}
                  <code className="mono">{activeReport?.changedService}</code> changes
                </p>
              </div>
            </div>

            {sortedImpacted.length === 0 ? (
              <div className="state-box" style={{ padding: '32px 20px' }}>
                <p className="state-description">
                  No impacted services recorded for{' '}
                  <code className="mono">{activeReport?.changedService}</code>.
                </p>
              </div>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>
                        <button
                          type="button"
                          className="th-sort-btn"
                          onClick={() => toggleSort('service')}
                        >
                          Service {renderSortIcon('service')}
                        </button>
                      </th>
                      <th>
                        <button
                          type="button"
                          className="th-sort-btn"
                          onClick={() => toggleSort('depth')}
                        >
                          Depth {renderSortIcon('depth')}
                        </button>
                      </th>
                      <th>Dependency Path</th>
                      <th>
                        <button
                          type="button"
                          className="th-sort-btn"
                          onClick={() => toggleSort('fanIn')}
                        >
                          Fan-in {renderSortIcon('fanIn')}
                        </button>
                      </th>
                      <th>
                        <button
                          type="button"
                          className="th-sort-btn"
                          onClick={() => toggleSort('hasTests')}
                        >
                          Tests {renderSortIcon('hasTests')}
                        </button>
                      </th>
                      <th>
                        <button
                          type="button"
                          className="th-sort-btn"
                          onClick={() => toggleSort('score')}
                        >
                          Risk Score {renderSortIcon('score')}
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedImpacted.map((item) => {
                      const riskMeta = getRiskMeta(item?.risk?.riskLevel)
                      const score = Number(item?.risk?.score) || 0
                      const isRowSelected =
                        selectedAffectedService === item.service

                      return (
                        <tr
                          key={item.service}
                          className={`row-clickable${
                            isRowSelected ? ' row-selected' : ''
                          }`}
                          onClick={() =>
                            setSelectedAffectedService((current) =>
                              current === item.service ? null : item.service
                            )
                          }
                        >
                          <td>
                            <code className="mono" style={{ fontWeight: 600 }}>
                              {item.service}
                            </code>
                          </td>
                          <td className="mono">{item.depth}</td>
                          <td>
                            <div className="path-chain">
                              {(item.path || []).map((step, idx) => (
                                <span
                                  key={`${step}-${idx}`}
                                  className="inline-flex-gap"
                                  style={{ gap: 4 }}
                                >
                                  {idx > 0 ? (
                                    <ArrowRight size={11} className="path-arrow" />
                                  ) : null}
                                  <span
                                    className={`path-node${
                                      idx === 0 ? ' origin' : ''
                                    }`}
                                  >
                                    {step}
                                  </span>
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="mono">
                            {item?.risk?.factors?.fanIn ?? 0}
                          </td>
                          <td>
                            <TestCoverageBadge
                              hasTests={item?.risk?.factors?.hasTests}
                            />
                          </td>
                          <td>
                            <div className="inline-flex-gap" style={{ gap: 10 }}>
                              <div className="score-cell">
                                <span style={{ minWidth: 24 }}>{score}</span>
                                <span className="score-bar" aria-hidden="true">
                                  <span
                                    className="score-bar-fill"
                                    style={{
                                      width: `${Math.max(0, Math.min(100, score))}%`,
                                      backgroundColor: riskMeta.color,
                                    }}
                                  />
                                </span>
                              </div>
                              <RiskBadge level={riskMeta.key} />
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
