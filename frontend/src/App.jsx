import React, { useState, useEffect, useMemo } from 'react';
import { pinyin } from 'pinyin-pro';

const API_BASE = '/api/vocab';
const WRONG_API_BASE = '/api/wrong';

function App() {
  // 상단 탭 상태: 'QUIZ' (퀴즈 화면) | 'MANAGE' (단어 등록/수정/삭제 화면)
  const [activeTab, setActiveTab] = useState('QUIZ');
  const [vocabList, setVocabList] = useState([]);

  // --- 퀴즈 관련 상태 ---
  const [quizQueue, setQuizQueue] = useState([]);
  const [mode, setMode] = useState(null); // 'SIMPLIFIED' | 'MEANING'
  const [currentIndex, setCurrentIndex] = useState(0);
  const [options, setOptions] = useState([]);
  const [selectedOption, setSelectedOption] = useState(null);
  const [score, setScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [showPinyin, setShowPinyin] = useState(false);
  const [isWrongReviewMode, setIsWrongReviewMode] = useState(false); // 오답 전용 복습 진행 여부

  // --- ★ Docker DB 오답노트 상태 ---
  const [wrongSimpToMean, setWrongSimpToMean] = useState([]);
  const [wrongMeanToSimp, setWrongMeanToSimp] = useState([]);

  // --- AI 자동 매핑 대량 등록 관련 상태 ---
  const [bulkSimplifiedInput, setBulkSimplifiedInput] = useState('');
  const [previewItems, setPreviewItems] = useState([]);
  const [isLoadingAutoFill, setIsLoadingAutoFill] = useState(false);

  // --- 수정(Edit) 관련 상태 ---
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ simplified: '', pinyin: '', meaning: '' });

  // 전체 단어 불러오기
  const fetchVocabList = () => {
    fetch(API_BASE)
      .then((res) => res.json())
      .then((data) => setVocabList(data))
      .catch((err) => console.error('단어 로드 실패:', err));
  };

  // DB에서 오답노트 목록 불러오기 (2개 모드 각각)
  const fetchWrongAnswers = async () => {
    try {
      const [res1, res2] = await Promise.all([
        fetch(`${WRONG_API_BASE}/SIMP_TO_MEAN`),
        fetch(`${WRONG_API_BASE}/MEAN_TO_SIMP`),
      ]);
      if (res1.ok) setWrongSimpToMean(await res1.json());
      if (res2.ok) setWrongMeanToSimp(await res2.json());
    } catch (err) {
      console.error('오답노트 로드 실패:', err);
    }
  };

  useEffect(() => {
    fetchVocabList();
    fetchWrongAnswers();
  }, []);

  // 배열 랜덤 섞기 (Fisher-Yates)
  const shuffleArray = (array) => {
    const arr = [...array];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  // =========================================================================
  // 1. 단어 등록 및 자동 매핑 로직
  // =========================================================================
  const handleAutoFill = async () => {
    const words = bulkSimplifiedInput
      .split('\n')
      .map((w) => w.trim())
      .filter(Boolean);

    if (words.length === 0) {
      alert('중국어 간체를 한 줄에 하나씩 입력해주세요.');
      return;
    }

    setIsLoadingAutoFill(true);
    try {
      const res = await fetch(`${API_BASE}/auto-fill`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(words),
      });

      if (!res.ok) {
        const errText = await res.text();
        throw new Error(errText || `서버 응답 오류 (${res.status})`);
      }


      const data = await res.json();

      const mappedWithPinyin = data.map((item) => ({
        simplified: item.simplified,
        pinyin: item.pinyin && item.pinyin.trim() !== ''
          ? item.pinyin
          : pinyin(item.simplified, { toneType: 'symbol', separator: '' }),
        meaning: item.meaning,
      }));

      setPreviewItems(mappedWithPinyin);
    } catch (err) {
      console.error(err);
      alert('자동 매핑 중 오류가 발생했습니다: ' + err.message);
    } finally {
      setIsLoadingAutoFill(false);
    }
  };

  const handleBulkInsert = async () => {
    if (previewItems.length === 0) return;

    try {
      const res = await fetch(`${API_BASE}/bulk`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(previewItems),
      });

      if (res.ok) {
        const result = await res.json();
        let message = `총 ${result.insertedCount}개 단어가 성공적으로 등록되었습니다.`;
        if (result.skippedCount > 0) {
          message += `\n(중복 제외 ${result.skippedCount}개: ${result.skippedWords.join(', ')})`;
        }
        alert(message);
        setBulkSimplifiedInput('');
        setPreviewItems([]);
        fetchVocabList();
      }
    } catch (err) {
      console.error('일괄 등록 오류:', err);
      alert('등록 중 오류가 발생했습니다.');
    }
  };

  const handlePreviewChange = (index, field, value) => {
    const updated = [...previewItems];
    updated[index][field] = value;
    setPreviewItems(updated);
  };

  // =========================================================================
  // 2. 단어 수정 및 삭제 로직
  // =========================================================================
  const startEdit = (vocab) => {
    setEditingId(vocab.id);
    setEditForm({
      simplified: vocab.simplified,
      pinyin: vocab.pinyin || '',
      meaning: vocab.meaning,
    });
  };

  const handleUpdate = async (id) => {
    if (!editForm.simplified.trim() || !editForm.meaning.trim()) {
      alert('간체와 뜻은 필수 입력 항목입니다.');
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editForm),
      });
      if (res.ok) {
        setEditingId(null);
        fetchVocabList();
      }
    } catch (err) {
      console.error('수정 실패:', err);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('이 단어를 삭제하시겠습니까?')) return;
    try {
      const res = await fetch(`${API_BASE}/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchVocabList();
      }
    } catch (err) {
      console.error('삭제 실패:', err);
    }
  };

  // =========================================================================
  // 3. 퀴즈 및 보기 생성 로직
  // =========================================================================
  const extractMeaningKeywords = (meaningStr) => {
    if (!meaningStr) return [];
    return meaningStr
      .split(/[,/;\.\s]+/)
      .map((word) => word.trim())
      .filter((word) => word.length > 0);
  };

  const hasSharedMeaning = (meaning1, meaning2) => {
    const words1 = extractMeaningKeywords(meaning1);
    const words2 = extractMeaningKeywords(meaning2);
    return words1.some((w1) =>
      words2.some((w2) => {
        if (w1 === w2) return true;
        if (w1.length >= 2 && w2.length >= 2) {
          return w1.includes(w2) || w2.includes(w1);
        }
        return false;
      })
    );
  };

  const startQuiz = (selectedMode, customList = null, isReview = false) => {
    const targetPool = customList || vocabList;
    if (targetPool.length < 4 && !isReview) {
      alert('4지선다 퀴즈를 진행하려면 최소 4개 이상의 단어가 필요합니다!');
      setActiveTab('MANAGE');
      return;
    }
    if (targetPool.length === 0) {
      alert('복습할 오답 단어가 없습니다!');
      return;
    }

    const shuffledQuestions = shuffleArray(targetPool);
    setQuizQueue(shuffledQuestions);
    setMode(selectedMode);
    setIsWrongReviewMode(isReview);
    setCurrentIndex(0);
    setScore(0);
    setIsFinished(false);
    setSelectedOption(null);
    setShowPinyin(false);
    generateOptions(shuffledQuestions[0], vocabList);
  };

  const generateOptions = (correctItem, allItems) => {
    const wrongCandidates = allItems.filter((item) => {
      if (item.simplified.trim() === correctItem.simplified.trim()) return false;
      if (hasSharedMeaning(item.meaning, correctItem.meaning)) return false;
      return true;
    });

    const uniqueWrongCandidates = [];
    for (const item of shuffleArray(wrongCandidates)) {
      const isOverlapping = uniqueWrongCandidates.some(
        (sel) => hasSharedMeaning(sel.meaning, item.meaning) || sel.simplified === item.simplified
      );
      if (!isOverlapping) {
        uniqueWrongCandidates.push(item);
      }
      if (uniqueWrongCandidates.length === 3) break;
    }

    let finalWrongOptions = uniqueWrongCandidates;
    if (finalWrongOptions.length < 3) {
      const fallback = allItems.filter((item) => item.simplified !== correctItem.simplified);
      finalWrongOptions = shuffleArray(fallback).slice(0, 3);
    }

    const combinedOptions = shuffleArray([correctItem, ...finalWrongOptions]);
    setOptions(combinedOptions);
  };

  // 정답 제출 및 DB 오답노트/별점 동기화
  const handleSelectOption = async (option) => {
    if (selectedOption !== null) return;
    setSelectedOption(option);

    const currentQ = quizQueue[currentIndex];
    const isCorrect = option.simplified === currentQ.simplified;
    const backendMode = mode === 'SIMPLIFIED' ? 'SIMP_TO_MEAN' : 'MEAN_TO_SIMP';

    if (isCorrect) {
      setScore((prev) => prev + 1);
      // 오답 복습 모드에서 정답 맞춤 -> DB 별 1개 추가 (5개 채우면 DB 자동 삭제)
      if (isWrongReviewMode) {
        try {
          await fetch(`${WRONG_API_BASE}/star`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              quizMode: backendMode,
              simplified: currentQ.simplified,
            }),
          });
          fetchWrongAnswers();
        } catch (err) {
          console.error('별점 갱신 실패:', err);
        }
      }
    } else {
      // 일반 퀴즈에서 오답 발생 -> DB 오답노트에 영구 저장
      if (!isWrongReviewMode) {
        try {
          await fetch(WRONG_API_BASE, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              quizMode: backendMode,
              simplified: currentQ.simplified,
              pinyin: currentQ.pinyin,
              meaning: currentQ.meaning,
            }),
          });
          fetchWrongAnswers();
        } catch (err) {
          console.error('오답 저장 실패:', err);
        }
      }
    }
  };

  const handleNextQuestion = () => {
    const nextIdx = currentIndex + 1;
    if (nextIdx < quizQueue.length) {
      setCurrentIndex(nextIdx);
      setSelectedOption(null);
      setShowPinyin(false);
      generateOptions(quizQueue[nextIdx], vocabList);
    } else {
      setIsFinished(true);
    }
  };

  const resetToHome = () => {
    setMode(null);
    setIsFinished(false);
    setIsWrongReviewMode(false);
  };

  // 수동 오답 삭제 (X 버튼)
  const handleRemoveWrongItem = async (quizMode, simplified) => {
    try {
      const res = await fetch(
        `${WRONG_API_BASE}?quizMode=${quizMode}&simplified=${encodeURIComponent(simplified)}`,
        { method: 'DELETE' }
      );
      if (res.ok) {
        fetchWrongAnswers();
      }
    } catch (err) {
      console.error('오답 삭제 실패:', err);
    }
  };

  const handleExportDictJson = async () => {
    try {
      const res = await fetch(`${API_BASE}/export-dict`);
      if (!res.ok) {
        throw new Error('dict.json 내보내기 실패');
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'dict.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      alert('dict.json 다운로드 중 오류가 발생했습니다.');
    }
  };  

  return (
    <div style={styles.pageWrapper}>
      {/* 상단 네비게이션 탭 */}
      <div style={styles.navBar}>
        <button
          style={activeTab === 'QUIZ' ? styles.activeNavBtn : styles.navBtn}
          onClick={() => { setActiveTab('QUIZ'); resetToHome(); }}
        >
          🎯 단어 퀴즈 & 오답노트
        </button>
        <button
          style={activeTab === 'MANAGE' ? styles.activeNavBtn : styles.navBtn}
          onClick={() => setActiveTab('MANAGE')}
        >
          단어장 관리 (복붙 등록 / 수정 / 삭제)
        </button>
      </div>

      {/* ==================== [탭 1] 퀴즈 & 하단 오답노트 화면 ==================== */}
      {activeTab === 'QUIZ' && (
        <div style={{ maxWidth: '900px', margin: '0 auto' }}>
          <div style={styles.container}>
            {!mode ? (
              <>
                <h1 style={styles.title}>중국어 단어 랜덤 퀴즈</h1>
                <p style={styles.subtitle}>현재 저장된 단어: 총 {vocabList.length}개</p>
                <div style={styles.modeBtnGroup}>
                  <button style={styles.modeBtn} onClick={() => startQuiz('SIMPLIFIED')}>
                    <h3>1. 간체 보고 뜻 맞추기</h3>
                    <p style={{ marginTop: '8px', color: '#6b7280', fontSize: '13px' }}>
                      간체 단어를 보고 올바른 한국어 뜻을 선택합니다.
                    </p>
                  </button>
                  <button style={styles.modeBtn} onClick={() => startQuiz('MEANING')}>
                    <h3>2. 한국어 뜻 보고 간체 맞추기</h3>
                    <p style={{ marginTop: '8px', color: '#6b7280', fontSize: '13px' }}>
                      한국어 뜻을 보고 올바른 간체 단어를 선택합니다.
                    </p>
                  </button>
                </div>
              </>
            ) : isFinished ? (
              <>
                <h1 style={styles.title}>
                  {isWrongReviewMode ? '🔥 오답 복습 완료!' : '퀴즈 완료!'}
                </h1>
                <h2 style={{ fontSize: '26px', margin: '20px 0' }}>
                  점수: {score} / {quizQueue.length}
                </h2>
                <div style={styles.modeBtnGroup}>
                  <button style={styles.actionBtn} onClick={() => startQuiz(mode, isWrongReviewMode ? quizQueue : null, isWrongReviewMode)}>
                    다시 풀기
                  </button>
                  <button style={{ ...styles.actionBtn, backgroundColor: '#6b7280' }} onClick={resetToHome}>
                    메인으로 돌아가기
                  </button>
                </div>
              </>
            ) : (
              <>
                <div style={styles.header}>
                  <span>진행도: {currentIndex + 1} / {quizQueue.length}</span>
                  {isWrongReviewMode && (
                    <span style={{ color: '#d97706', fontWeight: 'bold' }}>⭐ 오답 복습 모드</span>
                  )}
                  <span>점수: {score}</span>
                  <button style={styles.smallBtn} onClick={resetToHome}>나가기</button>
                </div>

                <div style={styles.questionBox}>
                  <div style={styles.questionLabel}>
                    {mode === 'SIMPLIFIED' ? '다음 중국어 간체의 알맞은 뜻은?' : '다음 뜻에 알맞은 간체 단어는?'}
                  </div>
                  <div style={styles.questionMain}>
                    {mode === 'SIMPLIFIED' ? quizQueue[currentIndex].simplified : quizQueue[currentIndex].meaning}
                  </div>

                  {quizQueue[currentIndex].pinyin && (
                    <div style={{ marginTop: '12px', minHeight: '28px' }}>
                      {(selectedOption !== null || showPinyin) ? (
                        <span style={styles.pinyinText}>[{quizQueue[currentIndex].pinyin}]</span>
                      ) : (
                        <button style={styles.hintBtn} onClick={() => setShowPinyin(true)}>
                          병음 힌트 보기
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div style={styles.optionsGrid}>
                  {options.map((option) => {
                    const isCorrect = option.simplified === quizQueue[currentIndex].simplified;
                    const isSelected = selectedOption?.simplified === option.simplified;

                    let btnStyle = { ...styles.optionBtn };
                    if (selectedOption !== null) {
                      if (isCorrect) {
                        btnStyle.backgroundColor = '#22c55e';
                        btnStyle.color = '#fff';
                      } else if (isSelected) {
                        btnStyle.backgroundColor = '#ef4444';
                        btnStyle.color = '#fff';
                      }
                    }

                    return (
                      <button
                        key={option.id || option.simplified}
                        style={btnStyle}
                        onClick={() => handleSelectOption(option)}
                        disabled={selectedOption !== null}
                      >
                        <div style={{ fontSize: '18px', fontWeight: 'bold' }}>
                          {mode === 'SIMPLIFIED' ? option.meaning : option.simplified}
                        </div>
                        {selectedOption !== null && (
                          <div style={{ fontSize: '13px', marginTop: '6px', opacity: 0.9 }}>
                            {mode === 'SIMPLIFIED'
                              ? `${option.simplified} ${option.pinyin ? `[${option.pinyin}]` : ''}`
                              : `${option.pinyin ? `[${option.pinyin}] ` : ''}${option.meaning}`}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {selectedOption !== null && (
                  <div style={styles.feedbackArea}>
                    <p style={{ fontSize: '17px', fontWeight: 'bold' }}>
                      {selectedOption.simplified === quizQueue[currentIndex].simplified
                        ? (isWrongReviewMode ? '⭕ 정답! (별 +1 추가)' : '⭕ 정답입니다!')
                        : `❌ 오답! 정답은 "${
                            mode === 'SIMPLIFIED'
                              ? quizQueue[currentIndex].meaning
                              : quizQueue[currentIndex].simplified
                          }" 입니다.`}
                    </p>
                    <button style={styles.actionBtn} onClick={handleNextQuestion}>
                      {currentIndex + 1 < quizQueue.length ? '다음 문제 →' : '결과 보기'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {/* ========================================================= */}
          {/* ★ 하단 오답노트 영역 (Docker DB 실시간 동기화) */}
          {/* ========================================================= */}
          {!mode && (
            <div style={styles.wrongSectionContainer}>
              <h2 style={styles.wrongSectionTitle}>📝 나만의 오답노트 (Docker DB)</h2>
              <p style={{ color: '#6b7280', fontSize: '14px', marginBottom: '16px' }}>
                틀린 문제는 DB에 영구 보존됩니다. 복습 퀴즈에서 맞출 때마다 별(⭐)이 쌓이고 5개를 채우면 자동 졸업(삭제)됩니다.
              </p>

              <div style={styles.wrongCardsGrid}>
                {/* 1. 간체 보고 뜻 맞추기 오답 */}
                <div style={styles.wrongCard}>
                  <div style={styles.wrongCardHeader}>
                    <div>
                      <strong style={{ fontSize: '15px' }}>1. 간체 ➔ 뜻 오답</strong>
                      <span style={styles.badgeCount}>{wrongSimpToMean.length}개</span>
                    </div>
                    <button
                      style={styles.reviewMiniBtn}
                      disabled={wrongSimpToMean.length === 0}
                      onClick={() => startQuiz('SIMPLIFIED', wrongSimpToMean, true)}
                    >
                      이 오답만 복습 퀴즈
                    </button>
                  </div>

                  <div style={styles.tableScroll}>
                    {wrongSimpToMean.length === 0 ? (
                      <div style={styles.emptyNote}>틀린 문제가 없습니다. 완벽합니다! ✨</div>
                    ) : (
                      <table style={styles.table}>
                        <thead>
                          <tr style={{ backgroundColor: '#f9fafb' }}>
                            <th style={styles.th}>단어 (간체/병음)</th>
                            <th style={styles.th}>한국어 뜻</th>
                            <th style={{ ...styles.th, width: '100px' }}>성취도 (5⭐)</th>
                            <th style={{ ...styles.th, width: '40px', textAlign: 'center' }}>삭제</th>
                          </tr>
                        </thead>
                        <tbody>
                          {wrongSimpToMean.map((item) => (
                            <tr key={item.simplified}>
                              <td style={styles.td}>
                                <strong>{item.simplified}</strong>
                                <div style={{ fontSize: '11px', color: '#6b7280' }}>{item.pinyin}</div>
                              </td>
                              <td style={styles.td}>{item.meaning}</td>
                              <td style={{ ...styles.td, color: '#f59e0b', fontSize: '13px' }}>
                                {'⭐'.repeat(item.stars)}
                                {'☆'.repeat(Math.max(0, 5 - item.stars))}
                              </td>
                              <td style={{ ...styles.td, textAlign: 'center' }}>
                                <button
                                  style={styles.deleteSmallBtn}
                                  onClick={() => handleRemoveWrongItem('SIMP_TO_MEAN', item.simplified)}
                                >
                                  ×
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>

                {/* 2. 뜻 보고 간체 맞추기 오답 */}
                <div style={styles.wrongCard}>
                  <div style={styles.wrongCardHeader}>
                    <div>
                      <strong style={{ fontSize: '15px' }}>2. 뜻 ➔ 간체 오답</strong>
                      <span style={styles.badgeCount}>{wrongMeanToSimp.length}개</span>
                    </div>
                    <button
                      style={styles.reviewMiniBtn}
                      disabled={wrongMeanToSimp.length === 0}
                      onClick={() => startQuiz('MEANING', wrongMeanToSimp, true)}
                    >
                      이 오답만 복습 퀴즈
                    </button>
                  </div>

                  <div style={styles.tableScroll}>
                    {wrongMeanToSimp.length === 0 ? (
                      <div style={styles.emptyNote}>틀린 문제가 없습니다. 완벽합니다! ✨</div>
                    ) : (
                      <table style={styles.table}>
                        <thead>
                          <tr style={{ backgroundColor: '#f9fafb' }}>
                            <th style={styles.th}>한국어 뜻</th>
                            <th style={styles.th}>단어 (간체/병음)</th>
                            <th style={{ ...styles.th, width: '100px' }}>성취도 (5⭐)</th>
                            <th style={{ ...styles.th, width: '40px', textAlign: 'center' }}>삭제</th>
                          </tr>
                        </thead>
                        <tbody>
                          {wrongMeanToSimp.map((item) => (
                            <tr key={item.simplified}>
                              <td style={styles.td}>{item.meaning}</td>
                              <td style={styles.td}>
                                <strong>{item.simplified}</strong>
                                <div style={{ fontSize: '11px', color: '#6b7280' }}>{item.pinyin}</div>
                              </td>
                              <td style={{ ...styles.td, color: '#f59e0b', fontSize: '13px' }}>
                                {'⭐'.repeat(item.stars)}
                                {'☆'.repeat(Math.max(0, 5 - item.stars))}
                              </td>
                              <td style={{ ...styles.td, textAlign: 'center' }}>
                                <button
                                  style={styles.deleteSmallBtn}
                                  onClick={() => handleRemoveWrongItem('MEAN_TO_SIMP', item.simplified)}
                                >
                                  ×
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ==================== [탭 2] 단어 관리 (대량 복붙 / 수정 / 삭제) ==================== */}
      {activeTab === 'MANAGE' && (
        <div style={{ ...styles.container, maxWidth: '850px', textAlign: 'left' , margin: '0 auto' }}>
          <h2 style={{ marginBottom: '8px', color: '#1f2937' }}>중국어 단어 자동 매핑 등록</h2>
          <p style={{ color: '#6b7280', fontSize: '14px', marginBottom: '16px' }}>
            중국어 간체만 줄바꿈(Enter)으로 구분해서 붙여넣으세요. 사전 데이터와 pinyin-pro가 병음과 한국어 뜻을 자동으로 매핑합니다.
          </p>

          <div style={{ marginBottom: '16px' }}>
            <label style={styles.label}>
              중국어 간체 목록 입력 (줄바꿈으로 구분)
            </label>
            <textarea
              style={{ ...styles.textarea, height: '140px' }}
              placeholder={'批准\n把握\n效率\n规律'}
              value={bulkSimplifiedInput}
              onChange={(e) => setBulkSimplifiedInput(e.target.value)}
            />
            <button
              style={{
                ...styles.actionBtn,
                marginTop: '10px',
                width: '100%',
                backgroundColor: isLoadingAutoFill ? '#9ca3af' : '#2563eb',
                cursor: isLoadingAutoFill ? 'not-allowed' : 'pointer',
              }}
              onClick={handleAutoFill}
              disabled={isLoadingAutoFill}
            >
              {isLoadingAutoFill ? '⚡ 병음 & 한국어 뜻 초고속 추출 중...' : '① 병음 & 한국어 뜻 자동 매핑하기'}
            </button>
          </div>

          {previewItems.length > 0 && (
            <div style={styles.previewBox}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                <strong>자동 매핑 결과 (총 {previewItems.length}건) - 수정 가능</strong>
                <button
                  style={{ ...styles.actionBtn, backgroundColor: '#16a34a' }}
                  onClick={handleBulkInsert}
                >
                  ② {previewItems.length}개 단어 DB에 최종 저장하기
                </button>
              </div>

              <div style={{ maxHeight: '220px', overflowY: 'auto', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
                <table style={styles.table}>
                  <thead>
                    <tr style={{ backgroundColor: '#f9fafb' }}>
                      <th style={{ ...styles.th, width: '50px' }}>순서</th>
                      <th style={{ ...styles.th, width: '120px' }}>간체</th>
                      <th style={{ ...styles.th, width: '180px' }}>병음</th>
                      <th style={styles.th}>한국어 뜻</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewItems.map((item, idx) => (
                      <tr key={idx} style={{ backgroundColor: '#fff' }}>
                        <td style={styles.td}>{idx + 1}</td>
                        <td style={{ ...styles.td, fontWeight: 'bold', fontSize: '16px' }}>{item.simplified}</td>
                        <td style={styles.td}>
                          <input
                            style={styles.editInput}
                            value={item.pinyin}
                            onChange={(e) => handlePreviewChange(idx, 'pinyin', e.target.value)}
                          />
                        </td>
                        <td style={styles.td}>
                          <input
                            style={styles.editInput}
                            value={item.meaning}
                            onChange={(e) => handlePreviewChange(idx, 'meaning', e.target.value)}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <hr style={{ margin: '35px 0', border: 'none', borderTop: '2px solid #f3f4f6' }} />

          <h2 style={{ marginBottom: '16px', color: '#1f2937' }}>
            등록된 단어 목록 ({vocabList.length}개)
            <button
              style={{ ...styles.actionBtn, backgroundColor: '#0f766e' }}
              onClick={handleExportDictJson}
            >
              dict.json으로 내보내기
            </button>
          </h2>

          <div style={{ maxHeight: '450px', overflowY: 'auto', border: '1px solid #e5e7eb', borderRadius: '8px' }}>
            <table style={styles.table}>
              <thead>
                <tr style={{ backgroundColor: '#f3f4f6' }}>
                  <th style={{ ...styles.th, width: '60px' }}>ID</th>
                  <th style={styles.th}>간체</th>
                  <th style={styles.th}>병음</th>
                  <th style={styles.th}>한국어 뜻</th>
                  <th style={{ ...styles.th, width: '140px', textAlign: 'center' }}>관리</th>
                </tr>
              </thead>
              <tbody>
                {vocabList.map((vocab,idx) => (
                  <tr key={vocab.id}>
                    <td style={styles.td}>{idx+1}</td>
                    {editingId === vocab.id ? (
                      <>
                        <td style={styles.td}>
                          <input
                            style={styles.editInput}
                            value={editForm.simplified}
                            onChange={(e) => setEditForm({ ...editForm, simplified: e.target.value })}
                          />
                        </td>
                        <td style={styles.td}>
                          <input
                            style={styles.editInput}
                            value={editForm.pinyin}
                            onChange={(e) => setEditForm({ ...editForm, pinyin: e.target.value })}
                          />
                        </td>
                        <td style={styles.td}>
                          <input
                            style={styles.editInput}
                            value={editForm.meaning}
                            onChange={(e) => setEditForm({ ...editForm, meaning: e.target.value })}
                          />
                        </td>
                        <td style={{ ...styles.td, textAlign: 'center' }}>
                          <button style={styles.saveSmallBtn} onClick={() => handleUpdate(vocab.id)}>저장</button>
                          <button style={styles.cancelSmallBtn} onClick={() => setEditingId(null)}>취소</button>
                        </td>
                      </>
                    ) : (
                      <>
                        <td style={{ ...styles.td, fontWeight: 'bold', fontSize: '18px' }}>{vocab.simplified}</td>
                        <td style={{ ...styles.td, color: '#2563eb' }}>{vocab.pinyin}</td>
                        <td style={styles.td}>{vocab.meaning}</td>
                        <td style={{ ...styles.td, textAlign: 'center' }}>
                          <button style={styles.editSmallBtn} onClick={() => startEdit(vocab)}>수정</button>
                          <button style={styles.deleteSmallBtn} onClick={() => handleDelete(vocab.id)}>삭제</button>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
                {vocabList.length === 0 && (
                  <tr>
                    <td colSpan="5" style={{ padding: '20px', textAlign: 'center', color: '#9ca3af' }}>
                      등록된 단어가 없습니다. 위 입력창에서 단어를 추가해보세요!
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// 스타일 정의
const styles = {
  pageWrapper: { minHeight: '100vh', backgroundColor: '#f3f4f6', paddingBottom: '50px', fontFamily: 'sans-serif' },
  navBar: {
    display: 'flex',
    justifyContent: 'center',
    gap: '12px',
    padding: '16px',
    backgroundColor: '#ffffff',
    boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
    marginBottom: '30px',
  },
  navBtn: {
    padding: '10px 20px',
    borderRadius: '8px',
    border: '1px solid #d1d5db',
    backgroundColor: '#fff',
    fontSize: '15px',
    fontWeight: 'bold',
    color: '#4b5563',
    cursor: 'pointer',
  },
  activeNavBtn: {
    padding: '10px 20px',
    borderRadius: '8px',
    border: 'none',
    backgroundColor: '#2563eb',
    fontSize: '15px',
    fontWeight: 'bold',
    color: '#ffffff',
    cursor: 'pointer',
  },
  container: {
    padding: '30px',
    borderRadius: '16px',
    boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
    backgroundColor: '#ffffff',
    textAlign: 'center',
    marginBottom: '28px',
  },
  title: { fontSize: '26px', marginBottom: '8px', color: '#1f2937' },
  subtitle: { color: '#6b7280', marginBottom: '28px' },
  modeBtnGroup: { display: 'flex', gap: '16px', justifyContent: 'center' },
  modeBtn: {
    flex: 1,
    padding: '24px 16px',
    borderRadius: '12px',
    border: '2px solid #e5e7eb',
    backgroundColor: '#f9fafb',
    cursor: 'pointer',
    textAlign: 'center',
  },
  header: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', fontWeight: 'bold' },
  smallBtn: { padding: '6px 12px', borderRadius: '6px', border: '1px solid #d1d5db', backgroundColor: '#fff', cursor: 'pointer' },
  questionBox: { padding: '36px 20px', backgroundColor: '#f8fafc', borderRadius: '12px', marginBottom: '24px' },
  questionLabel: { fontSize: '14px', color: '#6b7280', marginBottom: '10px' },
  questionMain: { fontSize: '40px', fontWeight: 'bold', color: '#111827' },
  pinyinText: { fontSize: '20px', color: '#2563eb', fontWeight: '500' },
  hintBtn: { padding: '4px 10px', fontSize: '13px', borderRadius: '6px', border: '1px solid #9ca3af', cursor: 'pointer', backgroundColor: '#fff' },
  optionsGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '20px' },
  optionBtn: { padding: '18px 12px', borderRadius: '10px', border: '1px solid #d1d5db', backgroundColor: '#fff', cursor: 'pointer' },
  feedbackArea: { marginTop: '16px', paddingTop: '16px', borderTop: '1px solid #e5e7eb' },
  actionBtn: { padding: '10px 20px', fontSize: '15px', fontWeight: 'bold', color: '#fff', backgroundColor: '#2563eb', border: 'none', borderRadius: '8px', cursor: 'pointer' },
  
  // 오답노트 전용 스타일
  wrongSectionContainer: {
    backgroundColor: '#fff',
    borderRadius: '16px',
    padding: '24px',
    boxShadow: '0 4px 16px rgba(0,0,0,0.06)',
  },
  wrongSectionTitle: { fontSize: '20px', fontWeight: '700', color: '#1f2937', marginBottom: '4px' },
  wrongCardsGrid: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' },
  wrongCard: { border: '1px solid #e5e7eb', borderRadius: '10px', padding: '16px', backgroundColor: '#fafafa' },
  wrongCardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' },
  badgeCount: { marginLeft: '6px', backgroundColor: '#fee2e2', color: '#b91c1c', padding: '2px 8px', borderRadius: '9999px', fontSize: '12px', fontWeight: 'bold' },
  reviewMiniBtn: { padding: '6px 12px', backgroundColor: '#dc2626', color: '#fff', border: 'none', borderRadius: '6px', fontSize: '12px', fontWeight: 'bold', cursor: 'pointer' },
  emptyNote: { textAlign: 'center', padding: '28px', color: '#9ca3af', fontSize: '13px' },
  tableScroll: { maxHeight: '250px', overflowY: 'auto', backgroundColor: '#fff', borderRadius: '6px', border: '1px solid #e5e7eb' },

  // 단어 관리 & 테이블 공통 스타일
  label: { display: 'block', fontSize: '13px', fontWeight: 'bold', color: '#374151', marginBottom: '6px' },
  textarea: { width: '100%', padding: '10px', borderRadius: '8px', border: '1px solid #d1d5db', fontSize: '14px', lineHeight: '1.5', boxSizing: 'border-box', resize: 'vertical' },
  previewBox: { padding: '16px', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' },
  table: { width: '100%', borderCollapse: 'collapse', fontSize: '13px' },
  th: { padding: '8px 10px', borderBottom: '1px solid #e5e7eb', textAlign: 'left', color: '#4b5563' },
  td: { padding: '8px 10px', borderBottom: '1px solid #f3f4f6' },
  editInput: { width: '90%', padding: '5px', borderRadius: '4px', border: '1px solid #9ca3af' },
  editSmallBtn: { padding: '4px 8px', marginRight: '4px', backgroundColor: '#e5e7eb', border: 'none', borderRadius: '4px', cursor: 'pointer' },
  deleteSmallBtn: { padding: '4px 8px', backgroundColor: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: '4px', cursor: 'pointer' },
  saveSmallBtn: { padding: '4px 8px', marginRight: '4px', backgroundColor: '#2563eb', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' },
  cancelSmallBtn: { padding: '4px 8px', backgroundColor: '#9ca3af', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' },
};

export default App;