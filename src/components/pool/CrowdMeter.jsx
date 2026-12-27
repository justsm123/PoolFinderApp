import { readSession, writeStorage } from '../../utils/storage';
import PropTypes from 'prop-types';
import { useState } from 'react';

const CROWD_LEVELS = {
  Quiet: {
    label: 'Quiet',
    color: '#22d37a',
    bg: 'rgba(34, 211, 122, 0.1)',
    border: 'rgba(34, 211, 122, 0.25)',
    description: 'Plenty of space. Great time for lap swimming and relaxing.',
    barWidth: '30%',
  },
  Moderate: {
    label: 'Moderate',
    color: '#fbbf24',
    bg: 'rgba(251, 191, 36, 0.1)',
    border: 'rgba(251, 191, 36, 0.25)',
    description:
      'Steady traffic. Some lap lanes are shared, family areas active.',
    barWidth: '60%',
  },
  Busy: {
    label: 'Busy',
    color: '#fb923c',
    bg: 'rgba(251, 146, 60, 0.1)',
    border: 'rgba(251, 146, 60, 0.25)',
    description:
      'Very popular. Most lanes are shared, lively family atmosphere.',
    barWidth: '90%',
  },
};

const CrowdMeter = ({ poolId }) => {
  const [report, setReport] = useState(() =>
    readSession(`crowd_report_${poolId}`),
  );
  const [isReporting, setIsReporting] = useState(false);
  const [hour] = useState(() => new Date().getHours());
  const hasReported = Object.hasOwn(CROWD_LEVELS, report);
  const estimate =
    hour >= 11 && hour <= 15
      ? 'Busy'
      : hour <= 9 || hour >= 19
        ? 'Quiet'
        : 'Moderate';
  const currentLevel = hasReported ? report : estimate;

  const handleReport = (level) => {
    writeStorage('sessionStorage', `crowd_report_${poolId}`, level);
    setReport(level);
    setIsReporting(false);
  };

  const activeLevel = CROWD_LEVELS[currentLevel] || CROWD_LEVELS.Moderate;

  return (
    <div className="glass-card" style={{ padding: 24, position: 'relative' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 12,
        }}
      >
        <h3
          style={{
            fontFamily: 'var(--font-heading)',
            fontSize: '1.1rem',
            fontWeight: 700,
            color: 'var(--text-primary)',
          }}
        >
          📈 Crowd Level
        </h3>
        <span
          style={{
            background: activeLevel.bg,
            color: activeLevel.color,
            border: `1px solid ${activeLevel.border}`,
            borderRadius: 'var(--radius-full)',
            padding: '4px 12px',
            fontSize: '0.78rem',
            fontWeight: 800,
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
          }}
        >
          {activeLevel.label}
        </span>
      </div>

      {/* Styled progress bar */}
      <div
        style={{
          height: 8,
          background: 'var(--border)',
          borderRadius: 4,
          overflow: 'hidden',
          marginBottom: 12,
          position: 'relative',
        }}
      >
        <div
          style={{
            height: '100%',
            width: activeLevel.barWidth,
            background: activeLevel.color,
            borderRadius: 4,
            transition: 'width 0.6s cubic-bezier(0.4, 0, 0.2, 1)',
          }}
        />
      </div>

      <p
        style={{
          fontSize: '0.8rem',
          color: 'var(--text-secondary)',
          lineHeight: 1.5,
          marginBottom: 20,
        }}
      >
        {activeLevel.description}
      </p>

      {/* Reporting section */}
      {!isReporting ? (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {hasReported ? '✓ Crowd report submitted' : 'Are you at this pool?'}
          </span>
          <button
            onClick={() => setIsReporting(true)}
            style={{
              fontSize: '0.78rem',
              fontWeight: 600,
              color: 'var(--accent-cyan)',
              cursor: 'pointer',
              borderBottom: '1px dashed var(--accent-cyan)',
              paddingBottom: 1,
            }}
          >
            {hasReported ? 'Change Report' : 'Report Crowd Status'}
          </button>
        </div>
      ) : (
        <div
          style={{
            background: 'rgba(255, 255, 255, 0.4)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-md)',
            padding: 12,
            animation: 'fadeIn 0.25s ease',
          }}
        >
          <p
            style={{
              fontSize: '0.75rem',
              fontWeight: 600,
              marginBottom: 8,
              color: 'var(--text-primary)',
            }}
          >
            Select current crowdedness:
          </p>
          <div style={{ display: 'flex', gap: 6 }}>
            {Object.keys(CROWD_LEVELS).map((level) => (
              <button
                key={level}
                onClick={() => handleReport(level)}
                style={{
                  flex: 1,
                  padding: '6px 0',
                  borderRadius: 'var(--radius-sm)',
                  border: `1px solid ${CROWD_LEVELS[level].color}`,
                  background:
                    currentLevel === level
                      ? CROWD_LEVELS[level].color
                      : 'transparent',
                  color:
                    currentLevel === level ? '#fff' : CROWD_LEVELS[level].color,
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  transition: 'var(--transition)',
                  cursor: 'pointer',
                }}
              >
                {level}
              </button>
            ))}
          </div>
          <button
            onClick={() => setIsReporting(false)}
            style={{
              display: 'block',
              width: '100%',
              textAlign: 'center',
              fontSize: '0.7rem',
              color: 'var(--text-muted)',
              marginTop: 8,
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
        </div>
      )}
    </div>
  );
};

CrowdMeter.propTypes = {
  poolId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
};

export default CrowdMeter;
