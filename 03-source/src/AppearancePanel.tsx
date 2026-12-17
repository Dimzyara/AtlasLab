import {useEffect, useRef, type CSSProperties, type KeyboardEvent} from 'react';
import {lineStyles,normalizeLineStyle,type Appearance} from './appearance';
import {Icon} from './Icons';
import {WorkspacePreferences} from './Workspace';
import {MaterialControls} from './MaterialControls';
import {materialStyle,type MaterialTarget} from './Material';
import {HelpCaption,HelpTip} from './HelpTip';
import {ConnectionPreview} from './ConnectionPreview';

const sections = {
  appearance: 'Оформление',
  diagrams: 'Схемы',
  motion: 'Движение',
  panels: 'Панели',
};

export type SettingsSection = keyof typeof sections;

type Props = {
  value: Appearance;
  onChange: (value: Appearance) => void;
  onClose: () => void;
  section: SettingsSection;
  onSectionChange: (section: SettingsSection) => void;
  systemReduced: boolean;
  anchor: {x: number; y: number};
  materialTargets: MaterialTarget[];
  currentObjectKey?: string;
  materialReveal?: {key: string; nonce: number};
};

export function AppearancePanel({value, onChange, onClose, section, onSectionChange, systemReduced, anchor, materialTargets, currentObjectKey, materialReveal}: Props) {
  const box = useRef<HTMLElement>(null);
  const scroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    return () => {
      if (previous?.isConnected) previous.focus({preventScroll: true});
    };
  }, []);
  useEffect(() => {
    if (scroll.current) scroll.current.scrollTop = 0;
    box.current?.querySelector<HTMLButtonElement>('.settings-sections [aria-pressed="true"]')?.focus({preventScroll: true});
  }, [section, materialReveal]);

  const patch = (change: Partial<Appearance>) => onChange({...value, ...change});
  const iconReduced = systemReduced || value.reduceMotion;
  const iconBlocked = iconReduced && !value.iconMotionOverride;
  const lineBlocked = systemReduced && !value.lineMotionOverride;

  function handleKeys(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onClose();
    }
    if (event.key !== 'Tab' || !box.current) return;
    const controls = Array.from(box.current.querySelectorAll<HTMLElement>('button, input, select, summary'));
    const visible = controls.filter(control => control.getClientRects().length && !control.hasAttribute('disabled'));
    const first = visible[0];
    const last = visible.at(-1);
    const target = event.shiftKey && document.activeElement === first ? last
      : !event.shiftKey && document.activeElement === last ? first : undefined;
    if (target) {
      event.preventDefault();
      target.focus();
    }
  }

  const style = {
    ...materialStyle(value, 'panel:appearance'),
    '--settings-x': anchor.x + 'px',
    '--settings-y': anchor.y + 'px',
  } as CSSProperties;

  return <section id="app-settings" className="appearance-panel settings-panel" ref={box} style={style} role="dialog" aria-label="Настройки программы" onKeyDown={handleKeys}>
    <button className="icon-button appearance-close" onClick={onClose} aria-label="Закрыть настройки"><Icon name="close"/></button>
    <div className="appearance-title">
      <h2>Настройки</h2>
      <HelpTip label="Хранение настроек">Настройки программы хранятся локально, отдельно от файла проекта.</HelpTip>
    </div>
    <div className="settings-sections" role="group" aria-label="Раздел настроек">
      {(Object.keys(sections) as SettingsSection[]).map(key =>
        <button key={key} aria-pressed={section === key} onClick={() => onSectionChange(key)}>{sections[key]}</button>)}
    </div>
    <div className="settings-content" ref={scroll}>
      <section aria-label={sections.appearance} hidden={section !== 'appearance'}>
        <h3>Тема интерфейса</h3>
        <div className="theme-options" role="group" aria-label="Тема интерфейса">{([{id:'light',name:'Светлая'},{id:'dark',name:'Тёмная'},{id:'system',name:'Системная'}] as const).map(theme=><button key={theme.id} aria-pressed={value.theme===theme.id} onClick={()=>patch({theme:theme.id})}>{theme.name}</button>)}</div>
        <div className="setting-toggle-row"><HelpCaption label="Без прозрачности" htmlFor="appearance-solid" help="Делает подложки непрозрачными. Чтобы снова менять их плотность, отключите эту настройку."/><input id="appearance-solid" type="checkbox" checked={value.solid} onChange={e=>patch({solid:e.target.checked})}/></div>
        <MaterialControls value={value} onChange={onChange} targets={materialTargets} preferredKey={currentObjectKey} revealKey={materialReveal?.key} revealToken={materialReveal?.nonce}/>
      </section>
      <section aria-label={sections.diagrams} hidden={section !== 'diagrams'}>
        <h3>Карточки и связи</h3>
        <div className="setting-toggle-row"><HelpCaption label="Краткие описания" htmlFor="appearance-object-summaries" help="Показывает короткое описание под именем и типом. Полные сведения доступны в свойствах объекта."/><input id="appearance-object-summaries" type="checkbox" checked={value.objectSummaries} onChange={e=>patch({objectSummaries:e.target.checked})}/></div>
        <div className="setting-toggle-row"><HelpCaption label="Связи между уровнями" htmlFor="appearance-projections" help="Проецирует связи вложенных компонентов на видимые родительские объекты. Нажатие открывает исходные каналы. Новые связи в модели не создаются."/><input id="appearance-projections" type="checkbox" checked={value.showProjections} onChange={e=>patch({showProjections:e.target.checked})}/></div>
        <h3>Производительность</h3>
        <div className="setting-toggle-row"><HelpCaption label="Упрощать обзор крупных схем" htmlFor="appearance-adaptive" help="На схемах больше 120 объектов при масштабе ниже 55% убирает второстепенные подписи, свечение и фоновое движение. Выбранные объекты и активный сценарий сохраняют акцент. При приближении детали возвращаются."/><input id="appearance-adaptive" type="checkbox" checked={value.adaptiveDetail} onChange={e=>patch({adaptiveDetail:e.target.checked})}/></div>
      </section>
      <section aria-label={sections.motion} hidden={section !== 'motion'}>
        <h3 id="appearance-effects-heading">Эффекты интерфейса</h3>
        <div role="group" aria-labelledby="appearance-effects-heading">
          <div className="setting-toggle-row"><HelpCaption label="Анимация значков" htmlFor="appearance-icon-motion" help="Движение внутри значков объектов на схеме."/><input id="appearance-icon-motion" type="checkbox" checked={value.iconMotion} onChange={e=>patch({iconMotion:e.target.checked})}/></div>
          <div className="setting-toggle-row"><HelpCaption label="Анимация связей" htmlFor="appearance-line-motion" help="Маркеры показывают направление связей на схеме."/><input id="appearance-line-motion" type="checkbox" checked={value.lineMotion} onChange={e=>patch({lineMotion:e.target.checked})}/></div>
          <div className="setting-toggle-row"><HelpCaption label="Неоновая подсветка" htmlFor="appearance-neon-icons" help="Свечение значков по типу объекта."/><input id="appearance-neon-icons" type="checkbox" checked={value.neonIcons} onChange={e=>patch({neonIcons:e.target.checked})}/></div>
          {value.iconMotion && iconReduced && <div className="line-motion-status">
            <small role="status">{iconBlocked ? 'Анимация значков приостановлена уменьшением движения' : 'Для значков разрешено движение'}</small>
            <button className="line-motion-action" onClick={()=>patch({iconMotionOverride:!value.iconMotionOverride})}>{iconBlocked ? 'Анимировать только значки' : 'Учитывать уменьшение движения для значков'}</button>
          </div>}
          {value.lineMotion && (value.reduceMotion || systemReduced) && <div className="line-motion-status">
            <small role="status">{value.reduceMotion ? 'Анимация связей приостановлена уменьшением движения' : lineBlocked ? 'Анимация связей приостановлена настройкой Windows' : 'Для связей разрешено движение'}</small>
            {systemReduced && !value.reduceMotion && <button className="line-motion-action" onClick={()=>patch({lineMotionOverride:!value.lineMotionOverride})}>{lineBlocked ? 'Анимировать только связи' : 'Учитывать настройку Windows для связей'}</button>}
          </div>}
        </div>
        <h3>Параметры связей</h3>
        <div className="setting-field"><HelpCaption label="Движение связей" htmlFor="appearance-lines" help="В режиме сценария движется связь, привязанная к текущему шагу."/><select id="appearance-lines" value={value.lines} disabled={!value.lineMotion} onChange={e=>patch({lines:e.target.value === 'scenario' ? 'scenario' : 'all'})}><option value="all">Все направления</option><option value="scenario">Только шаг сценария</option></select></div>
        <div className="setting-field">
          <HelpCaption label="Стиль анимации связей" htmlFor="appearance-line-style" help="На связи с наконечниками с обоих концов комета идёт туда и обратно. В точке слияния и волне сигналы движутся навстречу по одной линии."/>
          <select id="appearance-line-style" value={value.lineStyle} disabled={!value.lineMotion} onChange={event=>patch({lineStyle:normalizeLineStyle(event.target.value)})}>
            {Object.entries(lineStyles).map(([value,label])=><option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        <div className="setting-field"><label htmlFor="appearance-line-speed">Скорость линий</label><select id="appearance-line-speed" value={value.lineSpeed} disabled={!value.lineMotion} onChange={e => patch({lineSpeed: Number(e.target.value)})}><option value={.5}>Спокойная</option><option value={1}>Обычная</option><option value={2}>Быстрая</option></select></div>
        {section==='motion'&&<ConnectionPreview style={value.lineStyle} speed={value.lineSpeed} disabled={!value.lineMotion||value.reduceMotion||lineBlocked}/>}
        <h3>Общее движение</h3>
        <div className="setting-toggle-row"><HelpCaption label="Уменьшить движение" htmlFor="appearance-motion" help="Останавливает анимацию связей и сокращает переходы интерфейса. Для значков можно отдельно разрешить движение."/><input id="appearance-motion" type="checkbox" checked={value.reduceMotion} onChange={e=>patch({reduceMotion:e.target.checked})}/></div>
        <h3>Сценарии</h3>
        <div className="setting-field"><HelpCaption label="Автопросмотр: секунд на шаг" htmlFor="appearance-step" help="На развилке автопросмотр останавливается и ждёт выбора ветви."/><select id="appearance-step" value={value.stepSeconds} onChange={e=>patch({stepSeconds:Number(e.target.value)})}><option value={2}>2 секунды</option><option value={4}>4 секунды</option><option value={6}>6 секунд</option><option value={10}>10 секунд</option></select></div>
      </section>
      <section aria-label={sections.panels} hidden={section !== 'panels'}>
        <WorkspacePreferences/>
      </section>
    </div>
  </section>;
}
