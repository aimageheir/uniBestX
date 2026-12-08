type EchartEvent = (e: JsonObject) => void;

/**
 * 模拟 ECharts 对象，通过 WebView 进行交互。
 */
export default class WebviewEchart {
	private canvasId: string = "";
	private element: UniWebViewElement | null = null;
	private onEventMap: Map<string, EchartEvent> = new Map();
	private onceEventMap: Map<string, EchartEvent> = new Map();
    
	constructor(canvasId: string, element: UniWebViewElement | null = null){
		this.canvasId = canvasId
		this.element = element
	}

	evalJS(code: string){
		if (this.element != null) {
			this.element!.evalJS(code)
			return
		}
			if (this.canvasId != "") {
			const el = uni.getElementById(this.canvasId) as UniWebViewElement | null
			if (el != null) {
				this.element = el
				this.element!.evalJS(code)
				return
			}
		}
	}
	
	init(theme?: string, opts: JsonObject = {}){
		this.evalJS(`init(${JSON.stringify({theme, opts})})`)
	}
    
    onWebviewMsg(e: UniWebViewMessageEvent){
        console.log('onWebviewMsg', e.detail.data)
        for (let msg of e.detail.data) {
            const msgType = msg['type'] as string;
            const data = msg['data'] as JsonObject;
            
            // 长期监听的事件
           const onEventMap = this.onEventMap.get(msgType)
           
           if(onEventMap != null){
               onEventMap(data)
           }
           
           // 一次性事件
           const onceEvent = this.onceEventMap.get(msgType)
           if(onceEvent != null){
               onceEvent(data)
               this.onceEventMap.delete(msgType)
           }
        }
    }
	
	setOption(option: JsonObject, notMerge: boolean = false, lazyUpdate: boolean = false){
		this.evalJS(`setOption(${JSON.stringify(option)}, ${notMerge}, ${lazyUpdate})`)
	}
	
	getOption(success: EchartEvent){
	    this.onceEventMap.set('getOption', success)
	    this.evalJS(`getOption()`)
	}
	
	getWidth(success: EchartEvent){
	    this.onceEventMap.set('getWidth', success)
	    this.evalJS(`getWidth()`)
	}
	
	getHeight(success: EchartEvent){
	    this.onceEventMap.set('getHeight', success)
	    this.evalJS(`getHeight()`)
	}
 
    resize(option: JsonObject = {}){
        this.evalJS(`resize(${JSON.stringify(option)})`)
    }
    
    on(name: string, queryOrHandler: string | JsonObject | EchartEvent, handler?: EchartEvent){
        const query = handler != null ? queryOrHandler : null
        const callback = handler ?? queryOrHandler as EchartEvent
		this.onEventMap.set(name, callback)
        this.evalJS(`on(${JSON.stringify({name, query})})`)
    }
    
    off(name: string){
        this.evalJS(`off(${JSON.stringify({name})})`)
    }
    
    dispatchAction(option: JsonObject){
        this.evalJS(`dispatchAction(${JSON.stringify(option)})`)
    }
    
    showLoading(option: JsonObject){
        this.evalJS(`showLoading(${JSON.stringify(option)})`)
    }
    
    hideLoading(){
        this.evalJS(`hideLoading()`)
    }
    
    appendData(option: JsonObject){
        this.evalJS(`appendData(${JSON.stringify(option)})`)
    }
    
    canvasToTempFilePath(option: JsonObject){
        const success = option['success'] as (res: JsonObject) => void;
        this.onceEventMap.set('canvasToTempFilePath', success)
        this.evalJS(`canvasToTempFilePath()`)
    }   
	
    clear(){
        this.evalJS(`clear()`)
    }
	
    dispose(){
        this.evalJS(`dispose()`)
    }
}