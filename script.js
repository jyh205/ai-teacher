class AITeacher {
    constructor() {
        this.problemCanvas = document.getElementById('problemCanvas');
        this.annotationCanvas = document.getElementById('annotationCanvas');
        this.problemCtx = this.problemCanvas.getContext('2d');
        this.annotationCtx = this.annotationCanvas.getContext('2d');
        this.currentImage = null;
        this.annotations = [];
        
        this.initEventListeners();
    }

    initEventListeners() {
        const uploadArea = document.getElementById('uploadArea');
        const fileInput = document.getElementById('fileInput');
        const analyzeBtn = document.getElementById('analyzeBtn');
        const clearBtn = document.getElementById('clearBtn');
        const saveBtn = document.getElementById('saveBtn');

        // 文件上传事件
        uploadArea.addEventListener('click', () => fileInput.click());
        uploadArea.addEventListener('dragover', this.handleDragOver.bind(this));
        uploadArea.addEventListener('drop', this.handleDrop.bind(this));
        fileInput.addEventListener('change', this.handleFileSelect.bind(this));

        // 按钮事件
        analyzeBtn.addEventListener('click', this.analyzeImage.bind(this));
        clearBtn.addEventListener('click', this.clearAnnotations.bind(this));
        saveBtn.addEventListener('click', this.saveResult.bind(this));
    }

    handleDragOver(e) {
        e.preventDefault();
        document.getElementById('uploadArea').classList.add('dragover');
    }

    handleDrop(e) {
        e.preventDefault();
        document.getElementById('uploadArea').classList.remove('dragover');
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            this.loadImage(files[0]);
        }
    }

    handleFileSelect(e) {
        const file = e.target.files[0];
        if (file) {
            this.loadImage(file);
        }
    }

    loadImage(file) {
        if (!file.type.startsWith('image/')) {
            this.showError('请选择有效的图片文件');
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                this.currentImage = img;
                this.setupCanvas(img);
                this.drawProblemImage();
                document.getElementById('analyzeBtn').disabled = false;
                document.getElementById('controls').style.display = 'flex';
                this.hideError();
            };
            img.src = e.target.result;
        };
        reader.readAsDataURL(file);
    }

    setupCanvas(img) {
        const container = document.getElementById('canvasContainer');
        const maxWidth = container.clientWidth - 40;
        const maxHeight = 500;
        
        let { width, height } = this.calculateCanvasSize(img, maxWidth, maxHeight);
        
        // 设置两个canvas的尺寸
        [this.problemCanvas, this.annotationCanvas].forEach(canvas => {
            canvas.width = width;
            canvas.height = height;
            canvas.style.width = width + 'px';
            canvas.style.height = height + 'px';
        });

        // 清空容器中的提示文字
        container.innerHTML = '';
        container.appendChild(this.problemCanvas);
        container.appendChild(this.annotationCanvas);
    }

    calculateCanvasSize(img, maxWidth, maxHeight) {
        let { width, height } = img;
        
        // 按比例缩放以适应容器
        if (width > maxWidth) {
            height = (height * maxWidth) / width;
            width = maxWidth;
        }
        
        if (height > maxHeight) {
            width = (width * maxHeight) / height;
            height = maxHeight;
        }
        
        return { width: Math.floor(width), height: Math.floor(height) };
    }

    drawProblemImage() {
        if (!this.currentImage) return;
        
        this.problemCtx.clearRect(0, 0, this.problemCanvas.width, this.problemCanvas.height);
        this.problemCtx.drawImage(
            this.currentImage,
            0, 0,
            this.problemCanvas.width,
            this.problemCanvas.height
        );
    }

    async analyzeImage() {
        if (!this.currentImage) return;

        this.showLoading();
        document.getElementById('analyzeBtn').disabled = true;

        try {
            // 将图片转换为base64
            const imageData = this.getImageDataURL();
            
            // 调用后端API
            const response = await fetch('/api/analyze', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    image: imageData,
                    prompt: this.getAnalysisPrompt()
                })
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const result = await response.json();
            
            if (result.error) {
                throw new Error(result.error);
            }

            // 显示讲解内容
            this.displayExplanation(result.explanation);
            
            // 执行批注指令
            if (result.annotations && result.annotations.length > 0) {
                this.executeAnnotations(result.annotations);
            }

        } catch (error) {
            console.error('Analysis failed:', error);
            this.showError('分析失败: ' + error.message);
        } finally {
            this.hideLoading();
            document.getElementById('analyzeBtn').disabled = false;
        }
    }

    getImageDataURL() {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = this.currentImage.width;
        canvas.height = this.currentImage.height;
        ctx.drawImage(this.currentImage, 0, 0);
        return canvas.toDataURL('image/jpeg', 0.8);
    }

    getAnalysisPrompt() {
        return `请作为一名专业的数学老师，仔细分析这道题目。请：

1. 详细讲解解题思路和步骤
2. 如果发现错误，指出错误在哪里
3. 提供正确的解答方法
4. 解释相关的数学概念和知识点

同时，如果需要在图片上做批注（比如圈出错误、标注关键步骤等），请生成批注指令。

批注指令格式示例：
- 画圆圈: {"type": "circle", "x": 100, "y": 150, "radius": 25, "color": "red", "description": "这里计算错误"}
- 添加文字: {"type": "text", "x": 200, "y": 100, "text": "应该是12", "color": "blue", "fontSize": 16}
- 画箭头: {"type": "arrow", "x1": 50, "y1": 100, "x2": 150, "y2": 200, "color": "green"}
- 画线: {"type": "line", "x1": 50, "y1": 100, "x2": 200, "y2": 100, "color": "orange", "width": 3}

请返回JSON格式的响应，包含explanation(讲解内容)和annotations(批注指令数组)两个字段。`;
    }

    displayExplanation(explanation) {
        document.getElementById('explanationContent').textContent = explanation;
    }

    executeAnnotations(annotations) {
        this.clearAnnotations();
        this.annotations = annotations;
        
        // 设置canvas的缩放比例
        const scaleX = this.problemCanvas.width / this.currentImage.width;
        const scaleY = this.problemCanvas.height / this.currentImage.height;
        
        annotations.forEach(annotation => {
            this.drawAnnotation(annotation, scaleX, scaleY);
        });
    }

    drawAnnotation(annotation, scaleX, scaleY) {
        const ctx = this.annotationCtx;
        
        // 应用缩放
        const x = annotation.x * scaleX;
        const y = annotation.y * scaleY;
        
        ctx.strokeStyle = annotation.color || 'red';
        ctx.fillStyle = annotation.color || 'red';
        ctx.lineWidth = annotation.width || 3;
        
        switch (annotation.type) {
            case 'circle':
                ctx.beginPath();
                ctx.arc(x, y, (annotation.radius || 20) * Math.min(scaleX, scaleY), 0, 2 * Math.PI);
                ctx.stroke();
                break;
                
            case 'text':
                ctx.font = `${(annotation.fontSize || 16) * Math.min(scaleX, scaleY)}px Arial`;
                ctx.fillText(annotation.text, x, y);
                break;
                
            case 'arrow':
                this.drawArrow(ctx, x, y, annotation.x2 * scaleX, annotation.y2 * scaleY);
                break;
                
            case 'line':
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(annotation.x2 * scaleX, annotation.y2 * scaleY);
                ctx.stroke();
                break;
                
            case 'rectangle':
                ctx.strokeRect(x, y, 
                    annotation.width * scaleX, 
                    annotation.height * scaleY);
                break;
        }
    }

    drawArrow(ctx, x1, y1, x2, y2) {
        const headLength = 15;
        const angle = Math.atan2(y2 - y1, x2 - x1);
        
        // 画箭头主线
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        
        // 画箭头头部
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - headLength * Math.cos(angle - Math.PI / 6), 
                   y2 - headLength * Math.sin(angle - Math.PI / 6));
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - headLength * Math.cos(angle + Math.PI / 6), 
                   y2 - headLength * Math.sin(angle + Math.PI / 6));
        ctx.stroke();
    }

    clearAnnotations() {
        this.annotationCtx.clearRect(0, 0, this.annotationCanvas.width, this.annotationCanvas.height);
        this.annotations = [];
    }

    saveResult() {
        if (!this.currentImage) return;
        
        // 创建一个新canvas来合并两层
        const mergedCanvas = document.createElement('canvas');
        const mergedCtx = mergedCanvas.getContext('2d');
        
        mergedCanvas.width = this.problemCanvas.width;
        mergedCanvas.height = this.problemCanvas.height;
        
        // 绘制底层图片
        mergedCtx.drawImage(this.problemCanvas, 0, 0);
        
        // 绘制批注层
        mergedCtx.drawImage(this.annotationCanvas, 0, 0);
        
        // 下载合并后的图片
        const link = document.createElement('a');
        link.download = 'ai_teacher_result.png';
        link.href = mergedCanvas.toDataURL();
        link.click();
    }

    showLoading() {
        document.getElementById('loading').classList.add('show');
    }

    hideLoading() {
        document.getElementById('loading').classList.remove('show');
    }

    showError(message) {
        const errorElement = document.getElementById('errorMessage');
        errorElement.textContent = message;
        errorElement.style.display = 'block';
    }

    hideError() {
        document.getElementById('errorMessage').style.display = 'none';
    }
}

// 初始化应用
document.addEventListener('DOMContentLoaded', () => {
    new AITeacher();
});