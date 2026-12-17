import type {CSSProperties} from 'react';
import type {Node} from '@xyflow/react';
import type {CanvasPaint,Figure,ObjectModel} from './domain';
export type CardData={object:ObjectModel;children:number;viewCount:number;active:boolean;dim:boolean;linkEnd?:boolean;appearing?:boolean;locked?:boolean;enter:(id:string)=>void;material:CSSProperties;paint?:CanvasPaint;[key:string]:unknown};
export type CardNode=Node<CardData,'card'>;
export type FigureNode=Node<{figure:Figure;resize:(figure:Figure)=>void},'figure'>;
export type CanvasNode=CardNode|FigureNode;
