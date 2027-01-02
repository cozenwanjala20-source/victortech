import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Delete, History, Trash2 } from 'lucide-react';

function formatNumber(val) {
  if (typeof val === 'string') return val;
  if (!Number.isFinite(val)) return 'Error';
  // Clean floating point drift like 0.1 + 0.2 = 0.30000000000000004
  const rounded = parseFloat(val.toPrecision(12));
  const abs = Math.abs(rounded);
  if (abs >= 1e12 || (abs > 0 && abs < 1e-8)) {
    return rounded.toExponential(6).replace(/\.?0+e/, 'e');
  }
  const str = String(rounded);
  const [intPart, decPart] = str.split('.');
  const formattedInt = Number(intPart).toLocaleString('en-US');
  return decPart !== undefined ? `${formattedInt}.${decPart}` : formattedInt;
}

function computeBinary(a, b, op) {
  switch (op) {
    case '+':
      return a + b;
    case '−':
      return a - b;
    case '×':
      return a * b;
    case '÷':
      return b === 0 ? NaN : a / b;
    default:
      return b;
  }
}

export default function CalculatorApp() {
  const [display, setDisplay] = useState('0');
  const [storedValue, setStoredValue] = useState(null);
  const [pendingOp, setPendingOp] = useState(null);
  const [waitingForOperand, setWaitingForOperand] = useState(false);
  const [expression, setExpression] = useState('');
  const [memory, setMemory] = useState(0);
  const [history, setHistory] = useState([]);

  const isError = display === 'Error' || display === 'Cannot divide by 0';

  const inputDigit = useCallback(
    (digit) => {
      if (isError) {
        setDisplay(digit);
        setStoredValue(null);
        setPendingOp(null);
        setExpression('');
        setWaitingForOperand(false);
        return;
      }
      if (waitingForOperand) {
        setDisplay(digit);
        setWaitingForOperand(false);
      } else {
        setDisplay((prev) => {
          if (prev.replace(/[^0-9]/g, '').length >= 15) return prev;
          return prev === '0' ? digit : prev + digit;
        });
      }
    },
    [waitingForOperand, isError]
  );

  const inputDecimal = useCallback(() => {
    if (isError) {
      setDisplay('0.');
      setWaitingForOperand(false);
      return;
    }
    if (waitingForOperand) {
      setDisplay('0.');
      setWaitingForOperand(false);
      return;
    }
    setDisplay((prev) => (prev.includes('.') ? prev : `${prev}.`));
  }, [waitingForOperand, isError]);

  const clearAll = useCallback(() => {
    setDisplay('0');
    setStoredValue(null);
    setPendingOp(null);
    setWaitingForOperand(false);
    setExpression('');
  }, []);

  const clearEntry = useCallback(() => {
    setDisplay('0');
    if (isError) {
      setStoredValue(null);
      setPendingOp(null);
      setExpression('');
    }
  }, [isError]);

  const backspace = useCallback(() => {
    if (isError || waitingForOperand) {
      setDisplay('0');
      setWaitingForOperand(false);
      return;
    }
    setDisplay((prev) => {
      if (prev.length <= 1 || (prev.length === 2 && prev.startsWith('-'))) {
        return '0';
      }
      return prev.slice(0, -1);
    });
  }, [isError, waitingForOperand]);

  const toggleSign = useCallback(() => {
    if (isError || display === '0') return;
    setDisplay((prev) => (prev.startsWith('-') ? prev.slice(1) : `-${prev}`));
  }, [display, isError]);

  const applyPercent = useCallback(() => {
    if (isError) return;
    const val = parseFloat(display);
    if (!Number.isFinite(val)) return;
    const result =
      storedValue !== null && (pendingOp === '+' || pendingOp === '−')
        ? (storedValue * val) / 100
        : val / 100;
    setDisplay(String(parseFloat(result.toPrecision(12))));
  }, [display, storedValue, pendingOp, isError]);

  const applySquare = useCallback(() => {
    if (isError) return;
    const val = parseFloat(display);
    if (!Number.isFinite(val)) return;
    const result = parseFloat((val * val).toPrecision(12));
    setExpression(`${formatNumber(val)}²`);
    setDisplay(String(result));
    setWaitingForOperand(true);
    setHistory((prev) => [
      { id: Date.now(), expr: `${formatNumber(val)}²`, result: String(result) },
      ...prev.slice(0, 19),
    ]);
  }, [display, isError]);

  const applySqrt = useCallback(() => {
    if (isError) return;
    const val = parseFloat(display);
    if (!Number.isFinite(val) || val < 0) {
      setDisplay('Error');
      setWaitingForOperand(true);
      return;
    }
    const result = parseFloat(Math.sqrt(val).toPrecision(12));
    setExpression(`√(${formatNumber(val)})`);
    setDisplay(String(result));
    setWaitingForOperand(true);
    setHistory((prev) => [
      { id: Date.now(), expr: `√(${formatNumber(val)})`, result: String(result) },
      ...prev.slice(0, 19),
    ]);
  }, [display, isError]);

  const handleOperator = useCallback(
    (nextOp) => {
      if (isError) return;
      const inputVal = parseFloat(display);
      if (!Number.isFinite(inputVal)) return;

      if (storedValue === null) {
        setStoredValue(inputVal);
        setExpression(`${formatNumber(inputVal)} ${nextOp}`);
      } else if (pendingOp && !waitingForOperand) {
        const result = computeBinary(storedValue, inputVal, pendingOp);
        if (!Number.isFinite(result)) {
          setDisplay('Cannot divide by 0');
          setStoredValue(null);
          setPendingOp(null);
          setExpression('');
          setWaitingForOperand(true);
          return;
        }
        const cleanResult = parseFloat(result.toPrecision(12));
        setStoredValue(cleanResult);
        setDisplay(String(cleanResult));
        setExpression(`${formatNumber(cleanResult)} ${nextOp}`);
      } else {
        setExpression(`${formatNumber(storedValue)} ${nextOp}`);
      }

      setPendingOp(nextOp);
      setWaitingForOperand(true);
    },
    [display, storedValue, pendingOp, waitingForOperand, isError]
  );

  const handleEquals = useCallback(() => {
    if (isError || pendingOp === null || storedValue === null) return;
    const inputVal = parseFloat(display);
    if (!Number.isFinite(inputVal)) return;

    const exprText = `${formatNumber(storedValue)} ${pendingOp} ${formatNumber(inputVal)}`;
    const result = computeBinary(storedValue, inputVal, pendingOp);

    if (!Number.isFinite(result)) {
      setDisplay('Cannot divide by 0');
      setExpression(exprText);
      setStoredValue(null);
      setPendingOp(null);
      setWaitingForOperand(true);
      return;
    }

    const cleanResult = parseFloat(result.toPrecision(12));
    setDisplay(String(cleanResult));
    setExpression(`${exprText} =`);
    setStoredValue(null);
    setPendingOp(null);
    setWaitingForOperand(true);
    setHistory((prev) => [
      { id: Date.now(), expr: exprText, result: String(cleanResult) },
      ...prev.slice(0, 19),
    ]);
  }, [display, pendingOp, storedValue, isError]);

  // Keyboard support
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        inputDigit(e.key);
      } else if (e.key === '.') {
        e.preventDefault();
        inputDecimal();
      } else if (e.key === '+') {
        e.preventDefault();
        handleOperator('+');
      } else if (e.key === '-') {
        e.preventDefault();
        handleOperator('−');
      } else if (e.key === '*') {
        e.preventDefault();
        handleOperator('×');
      } else if (e.key === '/') {
        e.preventDefault();
        handleOperator('÷');
      } else if (e.key === '%') {
        e.preventDefault();
        applyPercent();
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        backspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        clearAll();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [inputDigit, inputDecimal, handleOperator, applyPercent, handleEquals, backspace, clearAll]);

  const numericDisplay = isError ? 0 : parseFloat(display) || 0;
  const formattedDisplay = isError
    ? display
    : display.endsWith('.')
      ? `${formatNumber(parseFloat(display))}.`
      : display.includes('.') && display.endsWith('0') && !waitingForOperand
        ? `${Number(display.split('.')[0]).toLocaleString('en-US')}.${display.split('.')[1]}`
        : formatNumber(parseFloat(display));

  const keyBtnBase =
    'h-13 sm:h-14 rounded-xl text-base font-semibold transition-colors cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-blue-600 tabular-nums';
  const numBtn = `${keyBtnBase} bg-white border border-slate-200 text-slate-900 hover:bg-slate-50 active:bg-slate-100`;
  const fnBtn = `${keyBtnBase} bg-slate-100 border border-slate-200 text-slate-700 hover:bg-slate-200/70`;
  const opBtn = (op) =>
    `${keyBtnBase} border ${
      pendingOp === op && waitingForOperand
        ? 'bg-blue-600 border-blue-600 text-white'
        : 'bg-blue-50 border-blue-100 text-blue-700 hover:bg-blue-100'
    }`;

  return (
    <section className="py-10 sm:py-14 bg-white min-h-[75vh]">
      <div className="mx-auto max-w-5xl px-5 sm:px-8">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-blue-600 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Projects</span>
        </Link>

        <div className="mt-5 max-w-2xl">
          <p className="text-sm font-semibold text-blue-600">Interactive App</p>
          <h1 className="mt-1.5 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Calculator
          </h1>
          <p className="mt-2 text-sm sm:text-base text-slate-600">
            A fast, keyboard-ready calculator with memory controls, quick math functions, and clickable calculation history.
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Calculator body */}
          <div className="lg:col-span-7 vt-card p-5 sm:p-6">
            {/* Memory bar */}
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-1">
                {[
                  { label: 'MC', action: () => setMemory(0), disabled: memory === 0 },
                  {
                    label: 'MR',
                    action: () => {
                      setDisplay(String(memory));
                      setWaitingForOperand(true);
                    },
                    disabled: memory === 0,
                  },
                  {
                    label: 'M+',
                    action: () => setMemory((m) => parseFloat((m + numericDisplay).toPrecision(12))),
                  },
                  {
                    label: 'M−',
                    action: () => setMemory((m) => parseFloat((m - numericDisplay).toPrecision(12))),
                  },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    disabled={item.disabled}
                    onClick={item.action}
                    className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              {memory !== 0 && (
                <span className="font-mono text-xs font-medium text-blue-600 tabular-nums">
                  M = {formatNumber(memory)}
                </span>
              )}
            </div>

            {/* Display */}
            <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 px-5 py-4 text-right min-h-[104px] flex flex-col justify-end overflow-hidden">
              <p className="font-mono text-xs sm:text-sm text-slate-500 min-h-[20px] truncate tabular-nums">
                {expression || ' '}
              </p>
              <p
                aria-live="polite"
                className={`font-mono font-bold tracking-tight text-slate-900 tabular-nums truncate mt-1 ${
                  isError ? 'text-xl sm:text-2xl text-red-600' : 'text-3xl sm:text-4xl'
                }`}
              >
                {formattedDisplay}
              </p>
            </div>

            {/* Keypad */}
            <div className="mt-4 grid grid-cols-4 gap-2.5">
              <button type="button" onClick={applyPercent} className={fnBtn}>
                %
              </button>
              <button type="button" onClick={clearEntry} className={fnBtn}>
                CE
              </button>
              <button type="button" onClick={clearAll} className={fnBtn}>
                AC
              </button>
              <button
                type="button"
                onClick={backspace}
                aria-label="Backspace"
                className={`${fnBtn} flex items-center justify-center`}
              >
                <Delete className="w-5 h-5" />
              </button>

              <button type="button" onClick={applySquare} className={fnBtn}>
                x²
              </button>
              <button type="button" onClick={applySqrt} className={fnBtn}>
                √x
              </button>
              <button type="button" onClick={toggleSign} className={fnBtn}>
                +/−
              </button>
              <button type="button" onClick={() => handleOperator('÷')} className={opBtn('÷')}>
                ÷
              </button>

              <button type="button" onClick={() => inputDigit('7')} className={numBtn}>
                7
              </button>
              <button type="button" onClick={() => inputDigit('8')} className={numBtn}>
                8
              </button>
              <button type="button" onClick={() => inputDigit('9')} className={numBtn}>
                9
              </button>
              <button type="button" onClick={() => handleOperator('×')} className={opBtn('×')}>
                ×
              </button>

              <button type="button" onClick={() => inputDigit('4')} className={numBtn}>
                4
              </button>
              <button type="button" onClick={() => inputDigit('5')} className={numBtn}>
                5
              </button>
              <button type="button" onClick={() => inputDigit('6')} className={numBtn}>
                6
              </button>
              <button type="button" onClick={() => handleOperator('−')} className={opBtn('−')}>
                −
              </button>

              <button type="button" onClick={() => inputDigit('1')} className={numBtn}>
                1
              </button>
              <button type="button" onClick={() => inputDigit('2')} className={numBtn}>
                2
              </button>
              <button type="button" onClick={() => inputDigit('3')} className={numBtn}>
                3
              </button>
              <button type="button" onClick={() => handleOperator('+')} className={opBtn('+')}>
                +
              </button>

              <button type="button" onClick={() => inputDigit('0')} className={`${numBtn} col-span-2`}>
                0
              </button>
              <button type="button" onClick={inputDecimal} className={numBtn}>
                .
              </button>
              <button
                type="button"
                onClick={handleEquals}
                className={`${keyBtnBase} bg-blue-600 border border-blue-600 text-white hover:bg-blue-700 active:bg-blue-800`}
              >
                =
              </button>
            </div>

            <p className="mt-4 text-xs text-slate-500">
              Keyboard shortcuts: numbers, operators (+ − * /), Enter to calculate, Backspace to delete, Esc to clear.
            </p>
          </div>

          {/* History panel */}
          <aside className="lg:col-span-5 vt-card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <History className="w-4 h-4 text-blue-600" />
                <span>Calculation History</span>
              </div>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-red-600 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear</span>
                </button>
              )}
            </div>

            {history.length === 0 ? (
              <p className="py-10 text-sm text-slate-500 text-center">
                Your recent calculations will appear here. Click any entry to reuse its result.
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
                {history.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setDisplay(item.result);
                        setExpression(`${item.expr} =`);
                        setWaitingForOperand(true);
                      }}
                      className="w-full py-3 px-2 rounded-lg text-right hover:bg-blue-50/70 transition-colors cursor-pointer"
                    >
                      <p className="font-mono text-xs text-slate-500 tabular-nums">{item.expr} =</p>
                      <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                        {formatNumber(parseFloat(item.result))}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}
