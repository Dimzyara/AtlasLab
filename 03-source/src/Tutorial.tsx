import {useState} from 'react';
import {EditorDialog} from './EditorFeatures';
import {LiveConnectionLesson} from './LiveConnectionLesson';
import {LiveTopicLesson} from './LiveTopicLessons';
import './tutorial.css';

const lessons=[
 {id:'architecture',title:'Объекты и связи',goal:'Создайте связь, раскройте группу и проследите отдельную линию.'},
 {id:'catalogue',title:'Поиск и свойства',goal:'Найдите очередь в общей модели и примените новое описание.'},
 {id:'scenario',title:'Сценарии',goal:'Запустите просмотр и выберите исход на развилке.'},
 {id:'notation',title:'BPMN и IDEF0',goal:'Создайте учебную схему и откройте редактор нужной нотации.'},
 {id:'workspace',title:'Рабочее пространство',goal:'Переместите панель, сохраните положение и восстановите его.'},
 {id:'exchange',title:'Сохранение и обмен',goal:'Сохраните учебную копию и подготовьте автономный HTML.'},
] as const;

export function Tutorial({onClose,reducedMotion}:{onClose:()=>void;reducedMotion:boolean}){
 const [index,setIndex]=useState(0);
 const lesson=lessons[index];
 return <EditorDialog title="Обучение Service Atlas" onClose={onClose}>
  <div className="atlas-tutorial" data-reduced={reducedMotion}>
   <nav className="tutorial-lessons" aria-label="Уроки">
    {lessons.map((item,i)=><button type="button" key={item.id} aria-current={index===i?'step':undefined} onClick={()=>setIndex(i)}>
     <span>{String(i+1).padStart(2,'0')}</span>{item.title}
    </button>)}
   </nav>
   <section className="tutorial-lesson" aria-label={lesson.title}>
    <div className="lesson-heading"><h3>{lesson.title}</h3><p>{lesson.goal}</p></div>
    {lesson.id==='architecture'?<LiveConnectionLesson reducedMotion={reducedMotion}/>:<LiveTopicLesson key={lesson.id} id={lesson.id}/>}
   </section>
  </div>
 </EditorDialog>;
}
