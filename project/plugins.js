var plugins_bb40132b_638b_4a9f_b028_d3fe47acc8d1 = 
{
    "init": function () {
		this._afterLoadResources = function () {
			// 本函数将在所有资源加载完毕后，游戏开启前被执行
			// core.ui.newInterface.init()
		}
	},
    "drawLight": function () {

		// 绘制灯光/漆黑层效果。调用方式 core.plugin.drawLight(...)
		// 【参数说明】
		// name：必填，要绘制到的画布名；可以是一个系统画布，或者是个自定义画布；如果不存在则创建
		// color：可选，只能是一个0~1之间的数，为不透明度的值。不填则默认为0.9。
		// lights：可选，一个数组，定义了每个独立的灯光。
		//        其中每一项是三元组 [x,y,r] x和y分别为该灯光的横纵坐标，r为该灯光的半径。
		// lightDec：可选，0到1之间，光从多少百分比才开始衰减（在此范围内保持全亮），不设置默认为0。
		//        比如lightDec为0.5代表，每个灯光部分内圈50%的范围全亮，50%以后才开始快速衰减。
		// 【调用样例】
		// core.plugin.drawLight('curtain'); // 在curtain层绘制全图不透明度0.9，等价于更改画面色调为[0,0,0,0.9]。
		// core.plugin.drawLight('ui', 0.95, [[25,11,46]]); // 在ui层绘制全图不透明度0.95，其中在(25,11)点存在一个半径为46的灯光效果。
		// core.plugin.drawLight('test', 0.2, [[25,11,46,0.1]]); // 创建一个test图层，不透明度0.2，其中在(25,11)点存在一个半径为46的灯光效果，灯光中心不透明度0.1。
		// core.plugin.drawLight('test2', 0.9, [[25,11,46],[105,121,88],[301,221,106]]); // 创建test2图层，且存在三个灯光效果，分别是中心(25,11)半径46，中心(105,121)半径88，中心(301,221)半径106。
		// core.plugin.drawLight('xxx', 0.3, [[25,11,46],[105,121,88,0.2]], 0.4); // 存在两个灯光效果，它们在内圈40%范围内保持全亮，40%后才开始衰减。
		this.drawLight = function (name, color, lights, lightDec) {

			// 清空色调层；也可以修改成其它层比如animate/weather层，或者用自己创建的canvas
			var ctx = core.getContextByName(name);
			if (ctx == null) {
				if (typeof name == 'string')
					ctx = core.createCanvas(name, 0, 0, core._PX_ || core.__PIXELS__, core._PY_ || core.__PIXELS__, 98);
				else return;
			}

			ctx.mozImageSmoothingEnabled = false;
			ctx.webkitImageSmoothingEnabled = false;
			ctx.msImageSmoothingEnabled = false;
			ctx.imageSmoothingEnabled = false;

			core.clearMap(name);
			// 绘制色调层，默认不透明度
			if (color == null) color = 0.9;
			ctx.fillStyle = "rgba(0,0,0," + color + ")";
			ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);

			lightDec = core.clamp(lightDec, 0, 1);

			// 绘制每个灯光效果
			ctx.globalCompositeOperation = 'destination-out';
			lights.forEach(function (light) {
				// 坐标，半径，中心不透明度
				var x = light[0],
					y = light[1],
					r = light[2];
				// 计算衰减距离
				var decDistance = parseInt(r * lightDec);
				// 正方形区域的直径和左上角坐标
				var grd = ctx.createRadialGradient(x, y, decDistance, x, y, r);
				grd.addColorStop(0, "rgba(0,0,0,1)");
				grd.addColorStop(1, "rgba(0,0,0,0)");
				ctx.beginPath();
				ctx.fillStyle = grd;
				ctx.arc(x, y, r, 0, 2 * Math.PI);
				ctx.fill();
			});
			ctx.globalCompositeOperation = 'source-over';
			// 可以在任何地方（如afterXXX或自定义脚本事件）调用函数，方法为  core.plugin.xxx();
		}
	},
    "shop": function () {
		// 【全局商店】相关的功能
		// 
		// 打开一个全局商店
		// shopId：要打开的商店id；noRoute：是否不计入录像
		this.openShop = function (shopId, noRoute) {
			var shop = core.status.shops[shopId];
			// Step 1: 检查能否打开此商店
			if (!this.canOpenShop(shopId)) {
				core.drawTip("该商店尚未开启");
				return false;
			}

			// Step 2: （如有必要）记录打开商店的脚本事件
			if (!noRoute) {
				core.status.route.push("shop:" + shopId);
			}

			// Step 3: 检查道具商店 or 公共事件
			if (shop.item) {
				if (core.openItemShop) {
					core.openItemShop(shopId);
				} else {
					core.playSound('操作失败');
					core.insertAction("道具商店插件不存在！请检查是否存在该插件！");
				}
				return;
			}
			if (shop.commonEvent) {
				core.insertCommonEvent(shop.commonEvent, shop.args);
				return;
			}

			_shouldProcessKeyUp = true;

			// Step 4: 执行标准公共商店    
			core.insertAction(this._convertShop(shop));
			return true;
		}

		////// 将一个全局商店转变成可预览的公共事件 //////
		this._convertShop = function (shop) {
			return [
				{ "type": "function", "function": "function() {core.addFlag('@temp@shop', 1);}" },
				{
					"type": "while",
					"condition": "true",
					"data": [
						// 检测能否访问该商店
						{
							"type": "if",
							"condition": "core.isShopVisited('" + shop.id + "')",
							"true": [
								// 可以访问，直接插入执行效果
								{ "type": "function", "function": "function() { core.plugin._convertShop_replaceChoices('" + shop.id + "', false) }" },
							],
							"false": [
								// 不能访问的情况下：检测能否预览
								{
									"type": "if",
									"condition": shop.disablePreview,
									"true": [
										// 不可预览，提示并退出
										{ "type": "playSound", "name": "操作失败" },
										"当前无法访问该商店！",
										{ "type": "break" },
									],
									"false": [
										// 可以预览：将商店全部内容进行替换
										{ "type": "tip", "text": "当前处于预览模式，不可购买" },
										{ "type": "function", "function": "function() { core.plugin._convertShop_replaceChoices('" + shop.id + "', true) }" },
									]
								}
							]
						}
					]
				},
				{ "type": "function", "function": "function() {core.addFlag('@temp@shop', -1);}" }
			];
		}

		this._convertShop_replaceChoices = function (shopId, previewMode) {
			var shop = core.status.shops[shopId];
			var choices = (shop.choices || []).filter(function (choice) {
				if (choice.condition == null || choice.condition == '') return true;
				try { return core.calValue(choice.condition); } catch (e) { return true; }
			}).map(function (choice) {
				var ableToBuy = core.calValue(choice.need);
				return {
					"text": choice.text,
					"icon": choice.icon,
					"color": ableToBuy && !previewMode ? choice.color : [153, 153, 153, 1],
					"action": ableToBuy && !previewMode ? [{ "type": "playSound", "name": "商店" }].concat(choice.action) : [
						{ "type": "playSound", "name": "操作失败" },
						{ "type": "tip", "text": previewMode ? "预览模式下不可购买" : "购买条件不足" }
					]
				};
			}).concat({ "text": "离开", "action": [{ "type": "playSound", "name": "取消" }, { "type": "break" }] });
			core.insertAction({ "type": "choices", "text": shop.text, "choices": choices });
		}

		/// 是否访问过某个快捷商店
		this.isShopVisited = function (id) {
			if (!core.hasFlag("__shops__")) core.setFlag("__shops__", {});
			var shops = core.getFlag("__shops__");
			if (!shops[id]) shops[id] = {};
			return shops[id].visited;
		}

		/// 当前应当显示的快捷商店列表
		this.listShopIds = function () {
			return Object.keys(core.status.shops).filter(function (id) {
				return core.isShopVisited(id) || !core.status.shops[id].mustEnable;
			});
		}

		/// 是否能够打开某个商店
		this.canOpenShop = function (id) {
			if (this.isShopVisited(id)) return true;
			var shop = core.status.shops[id];
			if (shop.item || shop.commonEvent || shop.mustEnable) return false;
			return true;
		}

		/// 启用或禁用某个快捷商店
		this.setShopVisited = function (id, visited) {
			if (!core.hasFlag("__shops__")) core.setFlag("__shops__", {});
			var shops = core.getFlag("__shops__");
			if (!shops[id]) shops[id] = {};
			if (visited) shops[id].visited = true;
			else delete shops[id].visited;
		}

		/// 能否使用快捷商店
		this.canUseQuickShop = function (id) {
			// 如果返回一个字符串，表示不能，字符串为不能使用的提示
			// 返回null代表可以使用

			// 检查当前楼层的canUseQuickShop选项是否为false
			if (core.status.thisMap.canUseQuickShop === false)
				return '当前楼层不能使用快捷商店。';
			return null;
		}

		var _shouldProcessKeyUp = true;

		/// 允许商店X键退出
		core.registerAction('keyUp', 'shops', function (keycode) {
			if (!core.status.lockControl || core.status.event.id != 'action') return false;
			if ((keycode == 13 || keycode == 32) && !_shouldProcessKeyUp) {
				_shouldProcessKeyUp = true;
				return true;
			}

			if (!core.hasFlag("@temp@shop") || core.status.event.data.type != 'choices') return false;
			var data = core.status.event.data.current;
			var choices = data.choices;
			var topIndex = core.actions._getChoicesTopIndex(choices.length);
			if (keycode == 88 || keycode == 27) { // X, ESC
				core.actions._clickAction(core._HALF_WIDTH_ || core.__HALF_SIZE__, topIndex + choices.length - 1);
				return true;
			}
			return false;
		}, 60);

		/// 允许长按空格或回车连续执行操作
		core.registerAction('keyDown', 'shops', function (keycode) {
			if (!core.status.lockControl || !core.hasFlag("@temp@shop") || core.status.event.id != 'action') return false;
			if (core.status.event.data.type != 'choices') return false;
			core.status.onShopLongDown = true;
			var data = core.status.event.data.current;
			var choices = data.choices;
			var topIndex = core.actions._getChoicesTopIndex(choices.length);
			if (keycode == 13 || keycode == 32) { // Space, Enter
				core.actions._clickAction(core._HALF_WIDTH_ || core.__HALF_SIZE__, topIndex + core.status.event.selection);
				_shouldProcessKeyUp = false;
				return true;
			}
			return false;
		}, 60);

		// 允许长按屏幕连续执行操作
		core.registerAction('longClick', 'shops', function (x, y, px, py) {
			if (!core.status.lockControl || !core.hasFlag("@temp@shop") || core.status.event.id != 'action') return false;
			if (core.status.event.data.type != 'choices') return false;
			var data = core.status.event.data.current;
			var choices = data.choices;
			var topIndex = core.actions._getChoicesTopIndex(choices.length);
			if (Math.abs(x - (core._HALF_WIDTH_ || core.__HALF_SIZE__)) <= 2 && y >= topIndex && y < topIndex + choices.length) {
				core.actions._clickAction(x, y);
				return true;
			}
			return false;
		}, 60);
	},
    "removeMap": function () {
		// 高层塔砍层插件，删除后不会存入存档，不可浏览地图也不可飞到。
		// 推荐用法：
		// 对于超高层或分区域塔，当在1区时将2区以后的地图删除；1区结束时恢复2区，进二区时删除1区地图，以此类推
		// 这样可以大幅减少存档空间，以及加快存读档速度

		// 删除楼层
		// core.removeMaps("MT1", "MT300") 删除MT1~MT300之间的全部层
		// core.removeMaps("MT10") 只删除MT10层
		this.removeMaps = function (fromId, toId) {
			toId = toId || fromId;
			var fromIndex = core.floorIds.indexOf(fromId),
				toIndex = core.floorIds.indexOf(toId);
			if (toIndex < 0) toIndex = core.floorIds.length - 1;
			flags.__visited__ = flags.__visited__ || {};
			flags.__removed__ = flags.__removed__ || [];
			flags.__disabled__ = flags.__disabled__ || {};
			flags.__leaveLoc__ = flags.__leaveLoc__ || {};
			for (var i = fromIndex; i <= toIndex; ++i) {
				var floorId = core.floorIds[i];
				if (core.status.maps[floorId].deleted) continue;
				delete flags.__visited__[floorId];
				flags.__removed__.push(floorId);
				delete flags.__disabled__[floorId];
				delete flags.__leaveLoc__[floorId];
				(core.status.autoEvents || []).forEach(function (event) {
					if (event.floorId == floorId && event.currentFloor) {
						core.autoEventExecuting(event.symbol, false);
						core.autoEventExecuted(event.symbol, false);
					}
				});
				core.status.maps[floorId].deleted = true;
				core.status.maps[floorId].canFlyTo = false;
				core.status.maps[floorId].canFlyFrom = false;
				core.status.maps[floorId].cannotViewMap = true;
			}
		}

		// 恢复楼层
		// core.resumeMaps("MT1", "MT300") 恢复MT1~MT300之间的全部层
		// core.resumeMaps("MT10") 只恢复MT10层
		this.resumeMaps = function (fromId, toId) {
			toId = toId || fromId;
			var fromIndex = core.floorIds.indexOf(fromId),
				toIndex = core.floorIds.indexOf(toId);
			if (toIndex < 0) toIndex = core.floorIds.length - 1;
			flags.__removed__ = flags.__removed__ || [];
			for (var i = fromIndex; i <= toIndex; ++i) {
				var floorId = core.floorIds[i];
				if (!core.status.maps[floorId].deleted) continue;
				flags.__removed__ = flags.__removed__.filter(function (f) { return f != floorId; });
				core.status.maps[floorId] = core.loadFloor(floorId);
			}
		}

		// 分区砍层相关
		var inAnyPartition = function (floorId) {
			var inPartition = false;
			(core.floorPartitions || []).forEach(function (floor) {
				var fromIndex = core.floorIds.indexOf(floor[0]);
				var toIndex = core.floorIds.indexOf(floor[1]);
				var index = core.floorIds.indexOf(floorId);
				if (fromIndex < 0 || index < 0) return;
				if (toIndex < 0) toIndex = core.floorIds.length - 1;
				if (index >= fromIndex && index <= toIndex) inPartition = true;
			});
			return inPartition;
		}

		// 分区砍层
		this.autoRemoveMaps = function (floorId) {
			if (main.mode != 'play' || !inAnyPartition(floorId)) return;
			// 根据分区信息自动砍层与恢复
			(core.floorPartitions || []).forEach(function (floor) {
				var fromIndex = core.floorIds.indexOf(floor[0]);
				var toIndex = core.floorIds.indexOf(floor[1]);
				var index = core.floorIds.indexOf(floorId);
				if (fromIndex < 0 || index < 0) return;
				if (toIndex < 0) toIndex = core.floorIds.length - 1;
				if (index >= fromIndex && index <= toIndex) {
					core.resumeMaps(core.floorIds[fromIndex], core.floorIds[toIndex]);
				} else {
					core.removeMaps(core.floorIds[fromIndex], core.floorIds[toIndex]);
				}
			});
		}
	},
    "fiveLayers": function () {
		// 是否启用五图层（增加背景2层和前景2层） 将__enable置为true即会启用；启用后请保存后刷新编辑器
		// 背景层2将会覆盖背景层 被事件层覆盖 前景层2将会覆盖前景层
		// 另外 请注意加入两个新图层 会让大地图的性能降低一些
		// 插件作者：ad
		var __enable = false;
		if (!__enable) return;

		// 创建新图层
		function createCanvas (name, zIndex) {
			if (!name) return;
			var canvas = document.createElement('canvas');
			canvas.id = name;
			canvas.className = 'gameCanvas anti-aliasing';
			// 编辑器模式下设置zIndex会导致加入的图层覆盖优先级过高
			if (main.mode != "editor") canvas.style.zIndex = zIndex || 0;
			// 将图层插入进游戏内容
			document.getElementById('gameDraw').appendChild(canvas);
			var ctx = canvas.getContext('2d');
			core.canvas[name] = ctx;
			canvas.width = core._PX_ || core.__PIXELS__;
			canvas.height = core._PY_ || core.__PIXELS__;
			return canvas;
		}

		var bg2Canvas = createCanvas('bg2', 20);
		var fg2Canvas = createCanvas('fg2', 63);
		// 大地图适配
		core.bigmap.canvas = ["bg2", "fg2", "bg", "event", "event2", "fg", "damage"];
		core.initStatus.bg2maps = {};
		core.initStatus.fg2maps = {};

		if (main.mode == 'editor') {
			/*插入编辑器的图层 不做此步新增图层无法在编辑器显示*/
			// 编辑器图层覆盖优先级 eui > efg > fg(前景层) > event2(48*32图块的事件层) > event(事件层) > bg(背景层)
			// 背景层2(bg2) 插入事件层(event)之前(即bg与event之间)
			document.getElementById('mapEdit').insertBefore(bg2Canvas, document.getElementById('event'));
			// 前景层2(fg2) 插入编辑器前景(efg)之前(即fg之后)
			document.getElementById('mapEdit').insertBefore(fg2Canvas, document.getElementById('ebm'));
			// 原本有三个图层 从4开始添加
			var num = 4;
			// 新增图层存入editor.dom中
			editor.dom.bg2c = core.canvas.bg2.canvas;
			editor.dom.bg2Ctx = core.canvas.bg2;
			editor.dom.fg2c = core.canvas.fg2.canvas;
			editor.dom.fg2Ctx = core.canvas.fg2;
			editor.dom.maps.push('bg2map', 'fg2map');
			editor.dom.canvas.push('bg2', 'fg2');

			// 创建编辑器上的按钮
			var createCanvasBtn = function (name) {
				// 电脑端创建按钮
				var input = document.createElement('input');
				// layerMod4/layerMod5
				var id = 'layerMod' + num++;
				// bg2map/fg2map
				var value = name + 'map';
				input.type = 'radio';
				input.name = 'layerMod';
				input.id = id;
				input.value = value;
				editor.dom[id] = input;
				input.onchange = function () {
					editor.uifunctions.setLayerMod(value);
				}
				return input;
			};

			var createCanvasBtn_mobile = function (name) {
				// 手机端往选择列表中添加子选项
				var input = document.createElement('option');
				var id = 'layerMod' + num++;
				var value = name + 'map';
				input.name = 'layerMod';
				input.value = value;
				editor.dom[id] = input;
				return input;
			};
			if (!editor.isMobile) {
				var input = createCanvasBtn('bg2');
				var input2 = createCanvasBtn('fg2');
				// 获取事件层及其父节点
				var child = document.getElementById('layerMod'),
					parent = child.parentNode;
				// 背景层2插入事件层前
				parent.insertBefore(input, child);
				// 不能直接更改背景层2的innerText 所以创建文本节点
				var txt = document.createTextNode('bg2');
				// 插入事件层前(即新插入的背景层2前)
				parent.insertBefore(txt, child);
				// 向最后插入前景层2(即插入前景层后)
				parent.appendChild(input2);
				var txt2 = document.createTextNode('fg2');
				parent.appendChild(txt2);
				parent.childNodes[2].replaceWith("bg");
				parent.childNodes[6].replaceWith("事件");
				parent.childNodes[8].replaceWith("fg");
			} else {
				var input = createCanvasBtn_mobile('bg2');
				var input2 = createCanvasBtn_mobile('fg2');
				// 手机端因为是选项 所以可以直接改innerText
				input.innerText = '背景层2';
				input2.innerText = '前景层2';
				var parent = document.getElementById('layerMod');
				parent.insertBefore(input, parent.children[1]);
				parent.appendChild(input2);
			}
		}

		var _loadFloor_doNotCopy = core.maps._loadFloor_doNotCopy;
		core.maps._loadFloor_doNotCopy = function () {
			return ["bg2map", "fg2map"].concat(_loadFloor_doNotCopy());
		}
		////// 绘制背景和前景层 //////
		core.maps._drawBg_draw = function (floorId, toDrawCtx, cacheCtx, config) {
			config.ctx = cacheCtx;
			core.maps._drawBg_drawBackground(floorId, config);
			// ------ 调整这两行的顺序来控制是先绘制贴图还是先绘制背景图块；后绘制的覆盖先绘制的。
			core.maps._drawFloorImages(floorId, config.ctx, 'bg', null, null, config.onMap);
			core.maps._drawBgFgMap(floorId, 'bg', config);
			if (config.onMap) {
				core.drawImage(toDrawCtx, cacheCtx.canvas, core.bigmap.v2 ? -32 : 0, core.bigmap.v2 ? -32 : 0);
				core.clearMap('bg2');
				core.clearMap(cacheCtx);
			}
			core.maps._drawBgFgMap(floorId, 'bg2', config);
			if (config.onMap) core.drawImage('bg2', cacheCtx.canvas, core.bigmap.v2 ? -32 : 0, core.bigmap.v2 ? -32 : 0);
			config.ctx = toDrawCtx;
		}
		core.maps._drawFg_draw = function (floorId, toDrawCtx, cacheCtx, config) {
			config.ctx = cacheCtx;
			// ------ 调整这两行的顺序来控制是先绘制贴图还是先绘制前景图块；后绘制的覆盖先绘制的。
			core.maps._drawFloorImages(floorId, config.ctx, 'fg', null, null, config.onMap);
			core.maps._drawBgFgMap(floorId, 'fg', config);
			if (config.onMap) {
				core.drawImage(toDrawCtx, cacheCtx.canvas, core.bigmap.v2 ? -32 : 0, core.bigmap.v2 ? -32 : 0);
				core.clearMap('fg2');
				core.clearMap(cacheCtx);
			}
			core.maps._drawBgFgMap(floorId, 'fg2', config);
			if (config.onMap) core.drawImage('fg2', cacheCtx.canvas, core.bigmap.v2 ? -32 : 0, core.bigmap.v2 ? -32 : 0);
			config.ctx = toDrawCtx;
		}
		////// 移动判定 //////
		core.maps._generateMovableArray_arrays = function (floorId) {
			return {
				bgArray: this.getBgMapArray(floorId),
				fgArray: this.getFgMapArray(floorId),
				eventArray: this.getMapArray(floorId),
				bg2Array: this._getBgFgMapArray('bg2', floorId),
				fg2Array: this._getBgFgMapArray('fg2', floorId)
			};
		}
	},
    "itemShop": function () {
		// 道具商店相关的插件
		// 可在全塔属性-全局商店中使用「道具商店」事件块进行编辑（如果找不到可以在入口方块中找）

		var shopId = null; // 当前商店ID
		var type = 0; // 当前正在选中的类型，0买入1卖出
		var selectItem = 0; // 当前正在选中的道具
		var selectCount = 0; // 当前已经选中的数量
		var page = 0;
		var totalPage = 0;
		var totalMoney = 0;
		var list = [];
		var shopInfo = null; // 商店信息
		var choices = []; // 商店选项
		var use = 'money';
		var useText = '金币';

		var bigFont = core.ui._buildFont(20, false),
			middleFont = core.ui._buildFont(18, false);

		this._drawItemShop = function () {
			// 绘制道具商店

			// Step 1: 背景和固定的几个文字
			core.ui._createUIEvent();
			core.clearMap('uievent');
			core.ui.clearUIEventSelector();
			core.setTextAlign('uievent', 'left');
			core.setTextBaseline('uievent', 'top');
			core.fillRect('uievent', 0, 0, 416, 416, 'black');
			core.drawWindowSkin('winskin.png', 'uievent', 0, 0, 416, 56);
			core.drawWindowSkin('winskin.png', 'uievent', 0, 56, 312, 56);
			core.drawWindowSkin('winskin.png', 'uievent', 0, 112, 312, 304);
			core.drawWindowSkin('winskin.png', 'uievent', 312, 56, 104, 56);
			core.drawWindowSkin('winskin.png', 'uievent', 312, 112, 104, 304);
			core.setFillStyle('uievent', 'white');
			core.setStrokeStyle('uievent', 'white');
			core.fillText("uievent", "购买", 32, 74, 'white', bigFont);
			core.fillText("uievent", "卖出", 132, 74);
			core.fillText("uievent", "离开", 232, 74);
			core.fillText("uievent", "当前" + useText, 324, 66, null, middleFont);
			core.setTextAlign("uievent", "right");
			core.fillText("uievent", core.formatBigNumber(core.status.hero[use]), 405, 89);
			core.setTextAlign("uievent", "left");
			core.ui.drawUIEventSelector(1, "winskin.png", 22 + 100 * type, 66, 60, 33);
			if (selectItem != null) {
				core.setTextAlign('uievent', 'center');
				core.fillText("uievent", type == 0 ? "买入个数" : "卖出个数", 364, 320, null, bigFont);
				core.fillText("uievent", "<   " + selectCount + "   >", 364, 350);
				core.fillText("uievent", "确定", 364, 380);
			}

			// Step 2：获得列表并展示
			list = choices.filter(function (one) {
				if (one.condition != null && one.condition != '') {
					try { if (!core.calValue(one.condition)) return false; } catch (e) { }
				}
				return (type == 0 && one.money != null) || (type == 1 && one.sell != null);
			});
			var per_page = 6;
			totalPage = Math.ceil(list.length / per_page);
			page = Math.floor((selectItem || 0) / per_page) + 1;

			// 绘制分页
			if (totalPage > 1) {
				var half = 156;
				core.setTextAlign('uievent', 'center');
				core.fillText('uievent', page + " / " + totalPage, half, 388, null, middleFont);
				if (page > 1) core.fillText('uievent', '上一页', half - 80, 388);
				if (page < totalPage) core.fillText('uievent', '下一页', half + 80, 388);
			}
			core.setTextAlign('uievent', 'left');

			// 绘制每一项
			var start = (page - 1) * per_page;
			for (var i = 0; i < per_page; ++i) {
				var curr = start + i;
				if (curr >= list.length) break;
				var item = list[curr];
				core.drawIcon('uievent', item.id, 10, 125 + i * 40);
				core.setTextAlign('uievent', 'left');
				core.fillText('uievent', core.material.items[item.id].name, 50, 132 + i * 40, null, bigFont);
				core.setTextAlign('uievent', 'right');
				core.fillText('uievent', (type == 0 ? core.calValue(item.money) : core.calValue(item.sell)) + useText + "/个", 300, 133 + i * 40, null, middleFont);
				core.setTextAlign("uievent", "left");
				if (curr == selectItem) {
					// 绘制描述，文字自动放缩
					var text = core.material.items[item.id].text || "该道具暂无描述";
					try { text = core.replaceText(text); } catch (e) { }
					for (var fontSize = 20; fontSize >= 8; fontSize -= 2) {
						var config = { left: 10, fontSize: fontSize, maxWidth: 403 };
						var height = core.getTextContentHeight(text, config);
						if (height <= 50) {
							config.top = (56 - height) / 2;
							core.drawTextContent("uievent", text, config);
							break;
						}
					}
					core.ui.drawUIEventSelector(2, "winskin.png", 8, 120 + i * 40, 295, 40);
					if (type == 0 && item.number != null) {
						core.fillText("uievent", "存货", 324, 132, null, bigFont);
						core.setTextAlign("uievent", "right");
						core.fillText("uievent", item.number, 406, 132, null, null, 40);
					} else if (type == 1) {
						core.fillText("uievent", "数量", 324, 132, null, bigFont);
						core.setTextAlign("uievent", "right");
						core.fillText("uievent", core.itemCount(item.id), 406, 132, null, null, 40);
					}
					core.setTextAlign("uievent", "left");
					core.fillText("uievent", "预计" + useText, 324, 250);
					core.setTextAlign("uievent", "right");
					totalMoney = selectCount * (type == 0 ? core.calValue(item.money) : core.calValue(item.sell));
					core.fillText("uievent", core.formatBigNumber(totalMoney), 405, 280);

					core.setTextAlign("uievent", "left");
					core.fillText("uievent", type == 0 ? "已购次数" : "已卖次数", 324, 170);
					core.setTextAlign("uievent", "right");
					core.fillText("uievent", (type == 0 ? item.money_count : item.sell_count) || 0, 405, 200);
				}
			}

			core.setTextAlign('uievent', 'left');
			core.setTextBaseline('uievent', 'alphabetic');
		}

		var _add = function (item, delta) {
			if (item == null) return;
			selectCount = core.clamp(
				selectCount + delta, 0,
				Math.min(type == 0 ? Math.floor(core.status.hero[use] / core.calValue(item.money)) : core.itemCount(item.id),
					type == 0 && item.number != null ? item.number : Number.MAX_SAFE_INTEGER)
			);
		}

		var _confirm = function (item) {
			if (item == null || selectCount == 0) return;
			if (type == 0) {
				core.status.hero[use] -= totalMoney;
				core.getItem(item.id, selectCount);
				core.stopSound();
				core.playSound('确定');
				if (item.number != null) item.number -= selectCount;
				item.money_count = (item.money_count || 0) + selectCount;
			} else {
				core.status.hero[use] += totalMoney;
				core.removeItem(item.id, selectCount);
				core.playSound('确定');
				core.drawTip("成功卖出" + selectCount + "个" + core.material.items[item.id].name, item.id);
				if (item.number != null) item.number += selectCount;
				item.sell_count = (item.sell_count || 0) + selectCount;
			}
			selectCount = 0;
		}

		this._performItemShopKeyBoard = function (keycode) {
			var item = list[selectItem] || null;
			// 键盘操作
			switch (keycode) {
				case 38: // up
					if (selectItem == null) break;
					if (selectItem == 0) selectItem = null;
					else selectItem--;
					selectCount = 0;
					break;
				case 37: // left
					if (selectItem == null) {
						if (type > 0) type--;
						break;
					}
					_add(item, -1);
					break;
				case 39: // right
					if (selectItem == null) {
						if (type < 2) type++;
						break;
					}
					_add(item, 1);
					break;
				case 40: // down
					if (selectItem == null) {
						if (list.length > 0) selectItem = 0;
						break;
					}
					if (list.length == 0) break;
					selectItem = Math.min(selectItem + 1, list.length - 1);
					selectCount = 0;
					break;
				case 13:
				case 32: // Enter/Space
					if (selectItem == null) {
						if (type == 2)
							core.insertAction({ "type": "break" });
						else if (list.length > 0)
							selectItem = 0;
						break;
					}
					_confirm(item);
					break;
				case 27: // ESC
					if (selectItem == null) {
						core.insertAction({ "type": "break" });
						break;
					}
					selectItem = null;
					break;
			}
		}

		this._performItemShopClick = function (px, py) {
			var item = list[selectItem] || null;
			// 鼠标操作
			if (px >= 22 && px <= 82 && py >= 71 && py <= 102) {
				// 买
				if (type != 0) {
					type = 0;
					selectItem = null;
					selectCount = 0;
				}
				return;
			}
			if (px >= 122 && px <= 182 && py >= 71 && py <= 102) {
				// 卖
				if (type != 1) {
					type = 1;
					selectItem = null;
					selectCount = 0;
				}
				return;
			}
			if (px >= 222 && px <= 282 && py >= 71 && py <= 102) // 离开
				return core.insertAction({ "type": "break" });
			// < >
			if (px >= 318 && px <= 341 && py >= 348 && py <= 376)
				return _add(item, -1);
			if (px >= 388 && px <= 416 && py >= 348 && py <= 376)
				return _add(item, 1);
			// 确定
			if (px >= 341 && px <= 387 && py >= 380 && py <= 407)
				return _confirm(item);

			// 上一页/下一页
			if (px >= 45 && px <= 105 && py >= 388) {
				if (page > 1) {
					selectItem -= 6;
					selectCount = 0;
				}
				return;
			}
			if (px >= 208 && px <= 268 && py >= 388) {
				if (page < totalPage) {
					selectItem = Math.min(selectItem + 6, list.length - 1);
					selectCount = 0;
				}
				return;
			}

			// 实际区域
			if (px >= 9 && px <= 300 && py >= 120 && py < 360) {
				if (list.length == 0) return;
				var index = parseInt((py - 120) / 40);
				var newItem = 6 * (page - 1) + index;
				if (newItem >= list.length) newItem = list.length - 1;
				if (newItem != selectItem) {
					selectItem = newItem;
					selectCount = 0;
				}
				return;
			}
		}

		this._performItemShopAction = function () {
			if (flags.type == 0) return this._performItemShopKeyBoard(flags.keycode);
			else return this._performItemShopClick(flags.px, flags.py);
		}

		this.openItemShop = function (itemShopId) {
			shopId = itemShopId;
			type = 0;
			page = 0;
			selectItem = null;
			selectCount = 0;
			core.isShopVisited(itemShopId);
			shopInfo = flags.__shops__[shopId];
			if (shopInfo.choices == null) shopInfo.choices = core.clone(core.status.shops[shopId].choices);
			choices = shopInfo.choices;
			use = core.status.shops[shopId].use;
			if (use != 'exp') use = 'money';
			useText = use == 'money' ? '金币' : '经验';

			core.insertAction([{
				"type": "while",
				"condition": "true",
				"data": [
					{ "type": "function", "function": "function () { core.plugin._drawItemShop(); }" },
					{ "type": "wait" },
					{ "type": "function", "function": "function() { core.plugin._performItemShopAction(); }" }
				]
			},
			{
				"type": "function",
				"function": "function () { core.deleteCanvas('uievent'); core.ui.clearUIEventSelector(); }"
			}
			]);
		}

	},
    "enemyLevel": function () {
		// 此插件将提供怪物手册中的怪物境界显示
		// 使用此插件需要先给每个怪物定义境界，方法如下：
		// 点击怪物的【配置表格】，找到“【怪物】相关的表格配置”，然后在【名称】仿照增加境界定义：
		/*
		 "level": {
			  "_leaf": true,
			  "_type": "textarea",
			  "_string": true,
			  "_data": "境界"
		 },
		 */
		// 然后保存刷新，可以看到怪物的属性定义中出现了【境界】。再开启本插件即可。

		// 是否开启本插件，默认禁用；将此改成 true 将启用本插件。
		var __enable = false;
		if (!__enable) return;

		// 这里定义每个境界的显示颜色；可以写'red', '#RRGGBB' 或者[r,g,b,a]四元数组
		var levelToColors = {
			"萌新一阶": "red",
			"萌新二阶": "#FF0000",
			"萌新三阶": [255, 0, 0, 1],
		};

		// 复写 _drawBook_drawName
		var originDrawBook = core.ui._drawBook_drawName;
		core.ui._drawBook_drawName = function (index, enemy, top, left, width) {
			// 如果没有境界，则直接调用原始代码绘制
			if (!enemy.level) return originDrawBook.call(core.ui, index, enemy, top, left, width);
			// 存在境界，则额外进行绘制
			core.setTextAlign('ui', 'center');
			if (enemy.specialText.length == 0) {
				core.fillText('ui', enemy.name, left + width / 2,
					top + 27, '#DDDDDD', this._buildFont(17, true));
				core.fillText('ui', enemy.level, left + width / 2,
					top + 51, core.arrayToRGBA(levelToColors[enemy.level] || '#DDDDDD'), this._buildFont(14, true));
			} else {
				core.fillText('ui', enemy.name, left + width / 2,
					top + 20, '#DDDDDD', this._buildFont(17, true), width);
				switch (enemy.specialText.length) {
					case 1:
						core.fillText('ui', enemy.specialText[0], left + width / 2,
							top + 38, core.arrayToRGBA((enemy.specialColor || [])[0] || '#FF6A6A'),
							this._buildFont(14, true), width);
						break;
					case 2:
						// Step 1: 计算字体
						var text = enemy.specialText[0] + "  " + enemy.specialText[1];
						core.setFontForMaxWidth('ui', text, width, this._buildFont(14, true));
						// Step 2: 计算总宽度
						var totalWidth = core.calWidth('ui', text);
						var leftWidth = core.calWidth('ui', enemy.specialText[0]);
						var rightWidth = core.calWidth('ui', enemy.specialText[1]);
						// Step 3: 绘制
						core.fillText('ui', enemy.specialText[0], left + (width + leftWidth - totalWidth) / 2,
							top + 38, core.arrayToRGBA((enemy.specialColor || [])[0] || '#FF6A6A'));
						core.fillText('ui', enemy.specialText[1], left + (width + totalWidth - rightWidth) / 2,
							top + 38, core.arrayToRGBA((enemy.specialColor || [])[1] || '#FF6A6A'));
						break;
					default:
						core.fillText('ui', '多属性...', left + width / 2,
							top + 38, '#FF6A6A', this._buildFont(14, true), width);
				}
				core.fillText('ui', enemy.level, left + width / 2,
					top + 56, core.arrayToRGBA(levelToColors[enemy.level] || '#DDDDDD'), this._buildFont(14, true));
			}
		}

		// 也可以复写其他的属性颜色如怪物攻防等，具体参见下面的例子的注释部分
		core.ui._drawBook_drawRow1 = function (index, enemy, top, left, width, position) {
			// 绘制第一行
			core.setTextAlign('ui', 'left');
			var b13 = this._buildFont(13, true),
				f13 = this._buildFont(13, false);
			var col1 = left,
				col2 = left + width * 9 / 25,
				col3 = left + width * 17 / 25;
			core.fillText('ui', '生命', col1, position, '#DDDDDD', f13);
			core.fillText('ui', core.formatBigNumber(enemy.hp || 0), col1 + 30, position, /*'red' */ null, b13);
			core.fillText('ui', '攻击', col2, position, null, f13);
			core.fillText('ui', core.formatBigNumber(enemy.atk || 0), col2 + 30, position, /* '#FF0000' */ null, b13);
			core.fillText('ui', '防御', col3, position, null, f13);
			core.fillText('ui', core.formatBigNumber(enemy.def || 0), col3 + 30, position, /* [255, 0, 0, 1] */ null, b13);
		}
	},
    "multiHeros": function () {
		// 多角色插件
		// Step 1: 启用本插件
		// Step 2: 定义每个新的角色各项初始数据（参见下方注释）
		// Step 3: 在游戏中的任何地方都可以调用 `core.changeHero()` 进行切换；也可以 `core.changeHero(1)` 来切换到某个具体的角色上

		// 是否开启本插件，默认禁用；将此改成 true 将启用本插件。
		var __enable = false;
		if (!__enable) return;

		// 在这里定义全部的新角色属性
		// 请注意，在这里定义的内容不会多角色共用，在切换时会进行恢复。
		// 你也可以自行新增或删除，比如不共用金币则可以加上"money"的初始化，不共用道具则可以加上"items"的初始化，
		// 多角色共用hp的话则删除hp，等等。总之，不共用的属性都在这里进行定义就好。
		var hero1 = {
			"floorId": "MT0", // 该角色初始楼层ID；如果共用楼层可以注释此项
			"image": "brave.png", // 角色的行走图名称；此项必填不然会报错
			"name": "1号角色",
			"lv": 1,
			"hp": 10000, // 如果HP共用可注释此项
			"atk": 1000,
			"def": 1000,
			"mdef": 0,
			// "money": 0, // 如果要不共用金币则取消此项注释
			// "exp": 0, // 如果要不共用经验则取消此项注释
			"loc": { "x": 0, "y": 0, "direction": "up" }, // 该角色初始位置；如果共用位置可注释此项
			"items": {
				"tools": {}, // 如果共用消耗道具（含钥匙）则可注释此项
				// "constants": {}, // 如果不共用永久道具（如手册）可取消注释此项
				"equips": {}, // 如果共用在背包的装备可注释此项
			},
			"equipment": [], // 如果共用装备可注释此项；此项和上面的「共用在背包的装备」需要拥有相同状态，不然可能出现问题
		};
		// 也可以类似新增其他角色
		// 新增的角色，各项属性共用与不共用的选择必须和上面完全相同，否则可能出现问题。
		// var hero2 = { ...

		var heroCount = 2; // 包含默认角色在内总共多少个角色，该值需手动修改。

		this.initHeros = function () {
			core.setFlag("hero1", core.clone(hero1)); // 将属性值存到变量中
			// core.setFlag("hero2", core.clone(hero2)); // 更多的角色也存入变量中；每个定义的角色都需要新增一行

			// 检测是否存在装备
			if (hero1.equipment) {
				if (!hero1.items || !hero1.items.equips) {
					alert('多角色插件的equipment和道具中的equips必须拥有相同状态！');
				}
				// 存99号套装为全空
				var saveEquips = core.getFlag("saveEquips", []);
				saveEquips[99] = [];
				core.setFlag("saveEquips", saveEquips);
			} else {
				if (hero1.items && hero1.items.equips) {
					alert('多角色插件的equipment和道具中的equips必须拥有相同状态！');
				}
			}
		}

		// 在游戏开始注入initHeros
		var _startGame_setHard = core.events._startGame_setHard;
		core.events._startGame_setHard = function () {
			_startGame_setHard.call(core.events);
			core.initHeros();
		}

		// 切换角色
		// 可以使用 core.changeHero() 来切换到下一个角色
		// 也可以 core.changeHero(1) 来切换到某个角色（默认角色为0）
		this.changeHero = function (toHeroId) {
			var currHeroId = core.getFlag("heroId", 0); // 获得当前角色ID
			if (toHeroId == null) {
				toHeroId = (currHeroId + 1) % heroCount;
			}
			if (currHeroId == toHeroId) return;

			var saveList = Object.keys(hero1);

			// 保存当前内容
			var toSave = {};
			// 暂时干掉 drawTip 和 音效，避免切装时的提示
			var _drawTip = core.ui.drawTip;
			core.ui.drawTip = function () { };
			var _playSound = core.control.playSound;
			core.control.playSound = function () { }
			// 记录当前录像，因为可能存在换装问题
			core.clearRouteFolding();
			var routeLength = core.status.route.length;
			// 优先判定装备
			if (hero1.equipment) {
				core.items.quickSaveEquip(100 + currHeroId);
				core.items.quickLoadEquip(99);
			}

			saveList.forEach(function (name) {
				if (name == 'floorId') toSave[name] = core.status.floorId; // 楼层单独设置
				else if (name == 'items') {
					toSave.items = core.clone(core.status.hero.items);
					Object.keys(toSave.items).forEach(function (one) {
						if (!hero1.items[one]) delete toSave.items[one];
					});
				} else toSave[name] = core.clone(core.status.hero[name]); // 使用core.clone()来创建新对象
			});

			core.setFlag("hero" + currHeroId, toSave); // 将当前角色信息进行保存
			var data = core.getFlag("hero" + toHeroId); // 获得要切换的角色保存内容

			// 设置角色的属性值
			saveList.forEach(function (name) {
				if (name == "floorId");
				else if (name == "items") {
					Object.keys(core.status.hero.items).forEach(function (one) {
						if (data.items[one]) core.status.hero.items[one] = core.clone(data.items[one]);
					});
				} else {
					core.status.hero[name] = core.clone(data[name]);
				}
			});
			// 最后装上装备
			if (hero1.equipment) {
				core.items.quickLoadEquip(100 + toHeroId);
			}

			core.ui.drawTip = _drawTip;
			core.control.playSound = _playSound;
			core.status.route = core.status.route.slice(0, routeLength);
			core.control._bindRoutePush();

			// 插入事件：改变角色行走图并进行楼层切换
			var toFloorId = data.floorId || core.status.floorId;
			var toLoc = data.loc || core.status.hero.loc;
			core.insertAction([
				{ "type": "setHeroIcon", "name": data.image || "hero.png" }, // 改变行走图
				// 同层则用changePos，不同层则用changeFloor；这是为了避免共用楼层造成触发eachArrive
				toFloorId != core.status.floorId ? {
					"type": "changeFloor",
					"floorId": toFloorId,
					"loc": [toLoc.x, toLoc.y],
					"direction": toLoc.direction,
					"time": 0 // 可以在这里设置切换时间
				} : { "type": "changePos", "loc": [toLoc.x, toLoc.y], "direction": toLoc.direction }
				// 你还可以在这里执行其他事件，比如增加或取消跟随效果
			]);
			core.setFlag("heroId", toHeroId); // 保存切换到的角色ID
		}
	},
    "heroFourFrames": function () {
		// 样板的勇士/跟随者移动时只使用2、4两帧，观感较差。本插件可以将四帧全用上。

		// 是否启用本插件
		var __enable = true;
		if (!__enable) return;

		["up", "down", "left", "right"].forEach(function (one) {
			// 指定中间帧动画
			core.material.icons.hero[one].midFoot = 2;
		});

		var heroMoving = function (timestamp) {
			if (core.status.heroMoving <= 0) return;
			if (timestamp - core.animateFrame.moveTime > core.values.moveSpeed) {
				core.animateFrame.leftLeg++;
				core.animateFrame.moveTime = timestamp;
			}
			core.drawHero(['stop', 'leftFoot', 'midFoot', 'rightFoot'][core.animateFrame.leftLeg % 4], 4 * core.status.heroMoving);
		}
		core.registerAnimationFrame('heroMoving', true, heroMoving);

		core.events._eventMoveHero_moving = function (step, moveSteps) {
			var curr = moveSteps[0];
			var direction = curr[0], x = core.getHeroLoc('x'), y = core.getHeroLoc('y');
			// ------ 前进/后退
			var o = direction == 'backward' ? -1 : 1;
			if (direction == 'forward' || direction == 'backward') direction = core.getHeroLoc('direction');
			var faceDirection = direction;
			if (direction == 'leftup' || direction == 'leftdown') faceDirection = 'left';
			if (direction == 'rightup' || direction == 'rightdown') faceDirection = 'right';
			core.setHeroLoc('direction', direction);
			if (curr[1] <= 0) {
				core.setHeroLoc('direction', faceDirection);
				moveSteps.shift();
				return true;
			}
			if (step <= 4) core.drawHero('stop', 4 * o * step);
			else if (step <= 8) core.drawHero('leftFoot', 4 * o * step);
			else if (step <= 12) core.drawHero('midFoot', 4 * o * (step - 8));
			else if (step <= 16) core.drawHero('rightFoot', 4 * o * (step - 8)); // if (step == 8) {
			if (step == 8 || step == 16) {
				core.setHeroLoc('x', x + o * core.utils.scan2[direction].x, true);
				core.setHeroLoc('y', y + o * core.utils.scan2[direction].y, true);
				core.updateFollowers();
				curr[1]--;
				if (curr[1] <= 0) moveSteps.shift();
				core.setHeroLoc('direction', faceDirection);
				return step == 16;
			}
			return false;
		}
	},
    "routeFixing": function () {
		// 是否开启本插件，true 表示启用，false 表示禁用。
		var __enable = true;
		if (!__enable) return;
		/*
		 使用说明：启用本插件后，录像回放时您可以用数字键1或6分别切换到原速或24倍速，
		 暂停播放时按数字键7（电脑按N）可以单步播放。（手机端可以点击难度单词切换出数字键）
		 数字键2-5可以进行录像自助精修，具体描述见下（实际弹窗请求您输入时不要带有任何空格）：
		 
		 up down left right 勇士向某个方向「行走一步或撞击」
		 item:ID 使用某件道具，如 item:bomb 表示使用炸弹
		 unEquip:n 卸掉身上第(n+1)件装备（n从0开始），如 unEquip:1 默认表示卸掉盾牌
		 equip:ID 穿上某件装备，如 equip:sword1 表示装上铁剑
		 saveEquip:n 将身上的当前套装保存到第n套快捷套装（n从0开始）
		 loadEquip:n 快捷换上之前保存好的第n套套装
		 fly:ID 使用楼传飞到某一层，如 fly:MT10 表示飞到主塔10层
		 choices:none 确认框/选择项「超时」（作者未设置超时时间则此项视为缺失）
		 choices:n 确认框/选择项选择第(n+1)项（选择项n从0开始，确认框n为0表示「确定」，1表示「取消」）
		 选择项n为负数时表示选择倒数第 -n 项，如 -1 表示最后一项（V2.8.2起标准全局商店的「离开」项）
		 此项缺失的话，确认框将选择作者指定的默认项（初始光标位置），选择项将弹窗请求补选（后台录像验证中选最后一项，可以复写函数来修改）
		 shop:ID 打开某个全局商店，如 shop:itemShop 表示打开道具商店。因此连载塔千万不要中途修改商店ID！
		 turn 单击勇士（Z键）转身，core.turnHero() 会产生此项，因此通过事件等方式强制让勇士转向应该用 core.setHeroLoc()
		 turn:dir 勇士转向某个方向，dir 可以为 up down left right（此项一般是读取自动存档产生的，属于样板的不良特性，请勿滥用）
		 getNext 轻按获得身边道具，优先获得面前的（面前没有则按上下左右顺序依次获得），身边如果没有道具则此项会被跳过
		 input:none “等待用户操作事件”中超时（作者未设置超时时间则此项会导致报错）
		 input:xxx 可能表示“等待用户操作事件”的一个操作（如按键操作将直接记录 input:keycode ），
		 也可能表示一个“接受用户输入数字”的输入，后者的情况下 xxx 为输入的整数。此项缺失的话前者将直接报错，后者将用0代替（后者现在支持负数了）
		 input2:xxx 可能表示“读取全局存储（core.getGlobal）”读取到的值，也可能表示一个“接受用户输入文本”的输入，
		 两种情况下 xxx 都为 base64 编码。此项缺失的话前者将重新现场读取，后者将用空字符串代替
		 no 走到可穿透的楼梯上不触发楼层切换事件，通过本插件可以让勇士停在旁边没有障碍物的楼梯上哦～
		 move:x:y 尝试瞬移到 [x,y] 点（不改变朝向），该点甚至可以和勇士相邻或者位于视野外
		 key:n 松开键值为n的键，如 key:49 表示松开大键盘数字键1，默认会触发使用破墙镐
		 click:n:px:py 点击自绘状态栏，n为0表示横屏1表示竖屏，[px,py] 为点击的像素坐标
		 random:n 生成了随机数n，即 core.rand2(num) 的返回结果，n必须在 [0,num-1] 范围，num必须为正整数。此项缺失将导致现场重新随机生成数值，可能导致回放结果不一致！
		 作者自定义的新项（一般为js对象，可以先JSON.stringify()再core.encodeBase64()得到纯英文数字的内容）需要用(半角圆括弧)括起来。
		 
		 当您使用数字键5将一些项追加到即将播放内容的开头时，请注意要逆序逐项追加，或者每追加一项就按下数字键7或字母键N单步播放一步。
		 但是【input input2 random choices】是被动读取的，单步播放如果触发了相应的事件就会连续读取，这时候只能提前逐项追加好。
		 电脑端熟练以后推荐直接在控制台操作 core.status.route 和 core.status.replay.toReplay（后者录像回放时才有），配合 core.push() 和 core.unshift() 更加灵活自由哦！
		 */
		core.actions.registerAction('onkeyUp', '_sys_onkeyUp_replay', function (e) {
			if (this._checkReplaying()) {
				if (e.keyCode == 27) // ESCAPE
					core.stopReplay();
				else if (e.keyCode == 90) // Z
					core.speedDownReplay();
				else if (e.keyCode == 67) // C
					core.speedUpReplay();
				else if (e.keyCode == 32) // SPACE
					core.triggerReplay();
				else if (e.keyCode == 65) // A
					core.rewindReplay();
				else if (e.keyCode == 83) // S
					core.control._replay_SL();
				else if (e.keyCode == 88) // X
					core.control._replay_book();
				else if (e.keyCode == 33 || e.keyCode == 34) // PgUp/PgDn
					core.control._replay_viewMap();
				else if (e.keyCode == 78) // N
					core.stepReplay();
				else if (e.keyCode == 84) // T
					core.control._replay_toolbox();
				else if (e.keyCode == 81) // Q
					core.control._replay_equipbox();
				else if (e.keyCode == 66) // B
					core.ui._drawStatistics();
				else if (e.keyCode == 49 || e.keyCode == 54) // 1/6，原速/24倍速播放
					core.setReplaySpeed(e.keyCode == 49 ? 1 : 24);
				else if (e.keyCode > 49 && e.keyCode < 54) { // 2-5，录像精修
					switch (e.keyCode - 48) {
						case 2: // pop
							alert("您已移除已录制内容的最后一项：" + core.status.route.pop());
							break;
						case 3: // push
							core.utils.myprompt("请输入您要追加到已录制内容末尾的项：", "", function (value) {
								if (value != null) core.status.route.push(value);
							});
							break;
						case 4: // shift
							alert("您已移除即将播放内容的第一项：" + core.status.replay.toReplay.shift());
							break;
						case 5: // unshift
							core.utils.myprompt("请输入您要追加到即将播放内容开头的项：", "", function (value) {
								if (value != null) core.status.replay.toReplay.unshift(value);
							});
					}
				}
				return true;
			}
		}, 100);
	},
    "numpad": function () {
		// 样板自带的整数输入事件为白屏弹窗且可以误输入任意非法内容但不支持负整数，观感较差。本插件可以将其美化成仿RM样式，使其支持负整数同时带有音效
		// 另一方面，4399等第三方平台不允许使用包括 core.myprompt() 和 core.myconfirm() 在内的弹窗，因此也需要此插件来替代，不然类似生命魔杖的道具就不好实现了
		// 关于负整数输入，V2.8.2原生支持其录像的压缩和解压，只是默认的 core.events._action_input() 函数将负数取了绝对值，可以只复写下面的 core.isReplaying() 部分来取消

		// 是否启用本插件，false表示禁用，true表示启用
		var __enable = true;
		if (!__enable) return;

		core.events._action_input = function (data, x, y, prefix) { // 复写整数输入事件
			if (core.isReplaying()) { // 录像回放时，处理方式不变，但增加负整数支持
				core.events.__action_getInput(core.replaceText(data.text, prefix), false, function (value) {
					value = parseInt(value) || 0; // 去掉了取绝对值的步骤
					core.status.route.push("input:" + value);
					core.setFlag("input", value);
					core.doAction();
				});
			} else {
				// 正常游戏中，采用暂停录制的方式然后用事件流循环“绘制-等待-变量操作”三板斧实现（按照13*13适配的）。
				// 您可以自行修改循环内的内容来适配15*15或其他需求，或干脆作为公共事件编辑。
				core.insertAction([
					// 记录当前录像长度，下面的循环结束后裁剪。达到“暂停录制”的效果
					{ "type": "function", "function": "function(){flags['@temp@length']=core.status.route.length}" },
					{ "type": "setValue", "name": "flag:input", "value": "0" },
					{
						"type": "while",
						"condition": "true",
						"data": [
							{ "type": "drawBackground", "background": "winskin.png", "x": 16, "y": 16, "width": 384, "height": 384 },
							{ "type": "drawIcon", "id": "X10181", "x": 32, "y": 288 },
							{ "type": "drawIcon", "id": "X10185", "x": 64, "y": 288 },
							{ "type": "drawIcon", "id": "X10186", "x": 96, "y": 288 },
							{ "type": "drawIcon", "id": "X10187", "x": 128, "y": 288 },
							{ "type": "drawIcon", "id": "X10188", "x": 160, "y": 288 },
							{ "type": "drawIcon", "id": "X10189", "x": 192, "y": 288 },
							{ "type": "drawIcon", "id": "X10193", "x": 224, "y": 288 },
							{ "type": "drawIcon", "id": "X10194", "x": 256, "y": 288 },
							{ "type": "drawIcon", "id": "X10195", "x": 288, "y": 288 },
							{ "type": "drawIcon", "id": "X10196", "x": 320, "y": 288 },
							{ "type": "drawIcon", "id": "X10197", "x": 352, "y": 288 },
							{ "type": "drawIcon", "id": "X10286", "x": 32, "y": 352 },
							{ "type": "drawIcon", "id": "X10169", "x": 96, "y": 352 },
							{ "type": "drawIcon", "id": "X10232", "x": 128, "y": 352 },
							{ "type": "drawIcon", "id": "X10185", "x": 320, "y": 352 },
							{ "type": "drawIcon", "id": "X10242", "x": 352, "y": 352 },
							{ "type": "fillBoldText", "x": 48, "y": 256, "style": [255, 255, 255, 1], "font": "bold 32px Consolas", "text": "${flag:input}" },
							{ "type": "fillBoldText", "x": 32, "y": 48, "style": [255, 255, 255, 1], "font": "16px Consolas", "text": core.replaceText(data.text, prefix) },
							{
								"type": "wait",
								"forceChild": true,
								"data": [{
									"case": "keyboard",
									"keycode": "48,49,50,51,52,53,54,55,56,57",
									"action": [
										// 按下数字键，追加到已输入内容的末尾，但禁止越界。变量：keycode-48就是末位数字
										{ "type": "playSound", "name": "光标移动" },
										{
											"type": "if",
											"condition": "(flag:input<0)",
											"true": [
												{ "type": "setValue", "name": "flag:input", "value": "10*flag:input-(flag:keycode-48)" },
											],
											"false": [
												{ "type": "setValue", "name": "flag:input", "value": "10*flag:input+(flag:keycode-48)" },
											]
										},
										{ "type": "setValue", "name": "flag:input", "value": "core.clamp(flag:input,-9e15,9e15)" },
									]
								},
								{
									"case": "keyboard",
									"keycode": "189",
									"action": [
										// 按下减号键，变更已输入内容的符号
										{ "type": "playSound", "name": "跳跃" },
										{ "type": "setValue", "name": "flag:input", "value": "-flag:input" },
									]
								},
								{
									"case": "keyboard",
									"keycode": "8",
									"action": [
										// 按下退格键，从已输入内容的末尾删除一位
										{ "type": "playSound", "name": "取消" },
										{ "type": "setValue", "name": "flag:input", "operator": "//=", "value": "10" },
									]
								},
								{
									"case": "keyboard",
									"keycode": "27",
									"action": [
										// 按下ESC键，清空已输入内容
										{ "type": "playSound", "name": "读档" },
										{ "type": "setValue", "name": "flag:input", "value": "0" },
									]
								},
								{
									"case": "keyboard",
									"keycode": "13",
									"action": [
										// 按下回车键，确定
										{ "type": "break", "n": 1 },
									]
								},
								{
									"case": "mouse",
									"px": [32, 63],
									"py": [288, 320],
									"action": [
										// 点击减号，变号。右边界写63防止和下面重叠
										{ "type": "playSound", "name": "跳跃" },
										{ "type": "setValue", "name": "flag:input", "value": "-flag:input" },
									]
								},
								{
									"case": "mouse",
									"px": [64, 384],
									"py": [288, 320],
									"action": [
										// 点击数字，追加到已输入内容的末尾，但禁止越界。变量：x-2就是末位数字
										{ "type": "playSound", "name": "光标移动" },
										{
											"type": "if",
											"condition": "(flag:input<0)",
											"true": [
												{ "type": "setValue", "name": "flag:input", "value": "10*flag:input-(flag:x-2)" },
											],
											"false": [
												{ "type": "setValue", "name": "flag:input", "value": "10*flag:input+(flag:x-2)" },
											]
										},
										{ "type": "setValue", "name": "flag:input", "value": "core.clamp(flag:input,-9e15,9e15)" },
									]
								},
								{
									"case": "mouse",
									"px": [32, 64],
									"py": [352, 384],
									"action": [
										// 点击左箭头，退格
										{ "type": "playSound", "name": "取消" },
										{ "type": "setValue", "name": "flag:input", "operator": "//=", "value": "10" },
									]
								},
								{
									"case": "mouse",
									"px": [96, 160],
									"py": [352, 384],
									"action": [
										// 点击CE，清空
										{ "type": "playSound", "name": "读档" },
										{ "type": "setValue", "name": "flag:input", "value": "0" },
									]
								},
								{
									"case": "mouse",
									"px": [320, 384],
									"py": [352, 384],
									"action": [
										// 点击OK，确定
										{ "type": "break", "n": 1 },
									]
								}
								]
							}
						]
					},
					{ "type": "clearMap" },
					// 裁剪录像，只保留'input:n'，然后继续录制
					{ "type": "function", "function": "function(){core.status.route.splice(flags['@temp@length']);core.status.route.push('input:'+core.getFlag('input',0))}" }
				], x, y);
				core.events.doAction();
			}
		}
	},
    "sprites": function () {
		// 基于canvas的sprite化，摘编整理自万宁魔塔
		// 
		// ---------------------------------------- 第一部分 js代码 （必装） --------------------------------------- //

		/* ---------------- 用法说明 ---------------- *
		 * 1. 创建sprite: var sprite = new Sprite(x, y, w, h, z, reference, name);
		 *   其中x y w h为画布的横纵坐标及长宽，reference为参考系，只能填game（相对于游戏画面）和window（相对于窗口）
		 *   且当为相对游戏画面时，长宽与坐标将会乘以放缩比例（相当于用createCanvas创建）
		 *   z为纵深，表示不同元素之间的覆盖关系，大的覆盖小的
		 *   name为自定义名称，可以不填
		 * 2. 删除: sprite.destroy();
		 * 3. 设置css特效: sprite.setCss(css);
		 *   其中css直接填 box-shadow: 0px 0px 10px black;的形式即可，与style标签与css文件内写法相同
		 *   对于已设置的特效，如果之后不需要再次设置，可以不填
		 * 4. 添加事件监听器: sprite.addEventListener(); 用法与html元素的addEventListener完全一致
		 * 5. 移除事件监听器: sprite.removeEventListener(); 用法与html元素的removeEventListener完全一致
		 * 6. 属性列表
		 *   (1) sprite.x | sprite.y | sprite.width | sprite.height | sprite.zIndex | sprite.reference 顾名思义
		 *   (2) sprite.canvas 该sprite的画布
		 *   (3) sprite.context 该画布的CanvasRenderingContext2d对象，即样板中常见的ctx
		 *   (4) sprite.count 不要改这个玩意
		 * 7. 使用样板api进行绘制
		 *   示例：
		 *   var ctx = sprite.context;
		 *   core.fillText(ctx, 'xxx', 100, 100);
		 *   core.fillRect(ctx, 0, 0, 50, 50);
		 *   当然也可以使用原生js
		 *   ctx.moveTo(0, 0);
		 *   ctx.bezierCurveTo(50, 50, 100, 0, 100, 50);
		 *   ctx.stroke();
		 * ---------------- 用法说明 ---------------- */

		var count = 0;

		/** 创建一个sprite画布
		 * @param {number} x
		 * @param {number} y
		 * @param {number} w
		 * @param {number} h
		 * @param {number} z
		 * @param {'game' | 'window'} reference 参考系，游戏画面或者窗口
		 * @param {string} name 可选，sprite的名称，方便通过core.dymCanvas获取
		 */
		function Sprite (x, y, w, h, z, reference, name) {
			this.x = x;
			this.y = y;
			this.width = w;
			this.height = h;
			this.zIndex = z;
			this.reference = reference;
			this.canvas = null;
			this.context = null;
			this.count = 0;
			this.name = name || '_sprite_' + count;
			this.style = null;
			/** 初始化 */
			this.init = function () {
				if (reference === 'window') {
					var canvas = document.createElement('canvas');
					this.canvas = canvas;
					this.context = canvas.getContext('2d');
					canvas.width = w;
					canvas.height = h;
					canvas.style.width = w + 'px';
					canvas.style.height = h + 'px';
					canvas.style.position = 'absolute';
					canvas.style.top = y + 'px';
					canvas.style.left = x + 'px';
					canvas.style.zIndex = z.toString();
					document.body.appendChild(canvas);
					this.style = canvas.style;
				} else {
					this.context = core.createCanvas(this.name || '_sprite_' + count, x, y, w, h, z);
					this.canvas = this.context.canvas;
					this.canvas.style.pointerEvents = 'auto';
					this.style = this.canvas.style;
				}
				this.count = count;
				count++;
			}
			this.init();

			/** 设置css特效
			 * @param {string} css
			 */
			this.setCss = function (css) {
				css = css.replace('\n', ';').replace(';;', ';');
				var effects = css.split(';');
				var self = this;
				effects.forEach(function (v) {
					var content = v.split(':');
					var name = content[0];
					var value = content[1];
					name = name.trim().split('-').reduce(function (pre, curr, i, a) {
						if (i === 0 && curr !== '') return curr;
						if (a[0] === '' && i === 1) return curr;
						return pre + curr.toUpperCase()[0] + curr.slice(1);
					}, '');
					var canvas = self.canvas;
					if (name in canvas.style) canvas.style[name] = value;
				});
				return this;
			}

			/** 
			 * 移动sprite
			 * @param {boolean} isDelta 是否是相对位置，如果是，那么sprite会相对于原先的位置进行移动
			 */
			this.move = function (x, y, isDelta) {
				if (x !== undefined && x !== null) this.x = x;
				if (y !== undefined && y !== null) this.y = y;
				if (this.reference === 'window') {
					var ele = this.canvas;
					ele.style.left = x + (isDelta ? parseFloat(ele.style.left) : 0) + 'px';
					ele.style.top = y + (isDelta ? parseFloat(ele.style.top) : 0) + 'px';
				} else core.relocateCanvas(this.context, x, y, isDelta);
				return this;
			}

			/** 
			 * 重新设置sprite的大小
			 * @param {boolean} styleOnly 是否只修改css效果，如果是，那么将会不高清，如果不是，那么会清空画布
			 */
			this.resize = function (w, h, styleOnly) {
				if (w !== undefined && w !== null) this.w = w;
				if (h !== undefined && h !== null) this.h = h;
				if (reference === 'window') {
					var ele = this.canvas;
					ele.style.width = w + 'px';
					ele.style.height = h + 'px';
					if (!styleOnly) {
						ele.width = w;
						ele.height = h;
					}
				} else core.resizeCanvas(this.context, w, h, styleOnly);
				return this;
			}

			/**
			 * 旋转画布
			 */
			this.rotate = function (angle, cx, cy) {
				if (this.reference === 'window') {
					var left = this.x;
					var top = this.y;
					this.canvas.style.transformOrigin = (cx - left) + 'px ' + (cy - top) + 'px';
					if (angle === 0) {
						canvas.style.transform = '';
					} else {
						canvas.style.transform = 'rotate(' + angle + 'deg)';
					}
				} else {
					core.rotateCanvas(this.context, angle, cx, cy);
				}
				return this;
			}

			/**
			 * 清除sprite
			 */
			this.clear = function (x, y, w, h) {
				if (this.reference === 'window') {
					this.context.clearRect(x, y, w, h);
				} else {
					core.clearMap(this.context, x, y, w, h);
				}
				return this;
			}

			/** 删除 */
			this.destroy = function () {
				if (this.reference === 'window') {
					if (this.canvas) document.body.removeChild(this.canvas);
				} else {
					core.deleteCanvas(this.name || '_sprite_' + this.count);
				}
			}

			/** 添加事件监听器 */
			this.addEventListener = function () {
				this.canvas.addEventListener.apply(this.canvas, arguments);
			}

			/** 移除事件监听器 */
			this.removeEventListener = function () {
				this.canvas.removeEventListener.apply(this.canvas, arguments);
			}
		}

		window.Sprite = Sprite;
	},
    "hotReload": function () {
		/* ---------- 功能说明 ---------- *

		1. 当 libs/ main.js index.html 中的任意一个文件被更改后，会自动刷新塔的页面
		2. 修改楼层文件后自动在塔的页面上显示出来，不需要刷新
		3. 修改脚本编辑或插件编写后也能自动更新更改的插件或脚本，但不保证不会出问题（一般都不会有问题的
		4. 修改图块属性、怪物属性等后会自动更新
		5. 当全塔属性被修改时，会自动刷新塔的页面
		6. 样板的 styles.css 被修改后也可以直接显示，不需要刷新
		7. 其余内容修改后不会自动更新也不会刷新

		/* ---------- 使用方式 ---------- *

		1. 前往 https://nodejs.org/en/ 下载node.js的LTS版本（点左边那个绿色按钮）并安装
		2. 将该插件复制到插件编写中
		3. 在造塔群的群文件-魔塔样板·改中找到server.js，下载并放到塔的根目录（与启动服务同一级）
		4. 在该目录下按下shift+鼠标右键（win11只按右键即可），选择在终端打开或在powershell打开
		5. 运行node server.js即可

		*/

		if (main.mode !== 'play' || main.replayChecking) return;

		/**
		 * 发送请求
		 * @param {string} url
		 * @param {string} type
		 * @param {string} data
		 * @returns {Promise<string>}
		 */
		async function post(url, type, data) {
			const xhr = new XMLHttpRequest();
			xhr.open(type, url);
			xhr.send(data);
			const res = await new Promise(res => {
				xhr.onload = e => {
					if (xhr.status !== 200) {
						console.error(`hot reload: http ${xhr.status}`);
						res('@error');
					} else res('success');
				};
				xhr.onerror = e => {
					res('@error');
					console.error(`hot reload: error on connection`);
				};
			});
			if (res === 'success') return xhr.response;
			else return '@error';
		}

		/**
		 * 热重载css
		 * @param {string} data
		 */
		function reloadCss(data) {
			const all = Array.from(document.getElementsByTagName('link'));
			all.forEach(v => {
				if (v.rel !== 'stylesheet') return;
				if (v.href === `http://127.0.0.1:3000/${data}`) {
					v.remove();
					const link = document.createElement('link');
					link.rel = 'stylesheet';
					link.type = 'text/css';
					link.href = data;
					document.head.appendChild(link);
					console.log(`css hot reload: ${data}`);
				}
			});
		}

		/**
		 * 热重载楼层
		 * @param {string} data
		 */
		async function reloadFloor(data) {
			// 首先重新加载main.floors对应的楼层
			await import(`/project/floors/${data}.js?v=${Date.now()}`);
			// 然后写入core.floors并解析
			core.floors[data] = main.floors[data];
			const floor = core.loadFloor(data);
			if (core.isPlaying()) {
				core.status.maps[data] = floor;
				delete core.status.mapBlockObjs[data];
				core.extractBlocks(data);
				if (data === core.status.floorId) {
					core.drawMap(data);
					core.setWeather(
						core.animateFrame.weather.type,
						core.animateFrame.weather.level
					);
				}
				core.updateStatusBar(true, true);
			}
			console.log(`floor hot reload: ${data}`);
		}

		/**
		 * 热重载脚本编辑及插件编写
		 * @param {string} data
		 */
		async function reloadScript(data) {
			if (data === 'plugins') {
				// 插件编写比较好办
				const before = plugins_bb40132b_638b_4a9f_b028_d3fe47acc8d1;
				// 这里不能用动态导入，因为动态导入会变成模块，变量就不是全局的了
				const script = document.createElement('script');
				script.src = `/project/plugins.js?v=${Date.now()}`;
				document.body.appendChild(script);
				await new Promise(res => {
					script.onload = () => res('success');
				});
				const after = plugins_bb40132b_638b_4a9f_b028_d3fe47acc8d1;
				// 找到差异的函数
				for (const id in before) {
					const fn = before[id];
					if (typeof fn !== 'function') continue;
					if (fn.toString() !== after[id]?.toString()) {
						try {
							core.plugin[id] = after[id];
							core.plugin[id].call(core.plugin);
							core.updateStatusBar(true, true);
							console.log(`plugin hot reload: ${id}`);
						} catch (e) {
							console.error(e);
						}
					}
				}
			} else if (data === 'functions') {
				// 脚本编辑略微麻烦点
				const before = functions_d6ad677b_427a_4623_b50f_a445a3b0ef8a;
				// 这里不能用动态导入，因为动态导入会变成模块，变量就不是全局的了
				const script = document.createElement('script');
				script.src = `/project/functions.js?v=${Date.now()}`;
				document.body.appendChild(script);
				await new Promise(res => {
					script.onload = () => res('success');
				});
				const after = functions_d6ad677b_427a_4623_b50f_a445a3b0ef8a;
				// 找到差异的函数
				for (const mod in before) {
					const fns = before[mod];
					for (const id in fns) {
						const fn = fns[id];
						if (typeof fn !== 'function' || id === 'hasSpecial')
							continue;
						const now = after[mod][id];
						if (fn.toString() !== now.toString()) {
							try {
								if (mod === 'events') {
									core.events.eventdata[id] = now;
								} else if (mod === 'enemys') {
									core.enemys.enemydata[id] = now;
								} else if (mod === 'actions') {
									core.actions.actionsdata[id] = now;
								} else if (mod === 'control') {
									core.control.controldata[id] = now;
								} else if (mod === 'ui') {
									core.ui.uidata[id] = now;
								}
								core.updateStatusBar(true, true);
								console.log(
									`function hot reload: ${mod}.${id}`
								);
							} catch (e) {
								console.error(e);
							}
						}
					}
				}
			}
		}

		/**
		 * 属性热重载，包括全塔属性等
		 * @param {string} data
		 */
		async function reloadData(data) {
			const script = document.createElement('script');
			script.src = `/project/${data}.js?v=${Date.now()}`;
			document.body.appendChild(script);
			await new Promise(res => {
				script.onload = () => res('success');
			});

			let after;
			if (data === 'data')
				after = data_a1e2fb4a_e986_4524_b0da_9b7ba7c0874d;
			if (data === 'enemys')
				after = enemys_fcae963b_31c9_42b4_b48c_bb48d09f3f80;
			if (data === 'icons')
				after = icons_4665ee12_3a1f_44a4_bea3_0fccba634dc1;
			if (data === 'items')
				after = items_296f5d02_12fd_4166_a7c1_b5e830c9ee3a;
			if (data === 'maps')
				after = maps_90f36752_8815_4be8_b32b_d7fad1d0542e;
			if (data === 'events')
				after = events_c12a15a8_c380_4b28_8144_256cba95f760;

			if (data === 'enemys') {
				core.enemys.enemys = after;
				for (var enemyId in after) {
					core.enemys.enemys[enemyId].id = enemyId;
				}
				core.material.enemys = core.getEnemys();
			} else if (data === 'icons') {
				core.icons.icons = after;
				core.material.icons = core.getIcons();
			} else if (data === 'items') {
				core.items.items = after;
				for (var itemId in after) {
					core.items.items[itemId].id = itemId;
				}
				core.material.items = core.getItems();
			} else if (data === 'maps') {
				core.maps.blocksInfo = after;
				core.status.mapBlockObjs = {};
				core.status.number2block = {};
				Object.values(core.status.maps).forEach(v => delete v.blocks);
				core.extractBlocks();
				core.setWeather(
					core.animateFrame.weather.type,
					core.animateFrame.weather.level
				);
				core.drawMap();
			} else if (data === 'events') {
				core.events.commonEvent = after.commonEvent;
			} else if (data === 'data') {
				location.reload();
			}
			core.updateStatusBar(true, true);
			console.log(`data hot reload: ${data}`);
		}

		// 初始化
		(async function () {
			const data = await post('/reload', 'POST', 'test');
			if (data === '@error') {
				console.log(`未检测到node服务，热重载插件将无法使用`);
			} else {
				console.log(`热重载插件加载成功`);
				// reload
				setInterval(async () => {
					const res = await post('/reload', 'POST');
					if (res === '@error') return;
					if (res === 'true') location.reload();
					else return;
				}, 1000);

				// hot reload
				setInterval(async () => {
					const res = await post('/hotReload', 'POST');
					const data = res.split('@@');
					data.forEach(v => {
						if (v === '') return;
						const [type, file] = v.split(':');
						if (type === 'css') reloadCss(file);
						if (type === 'data') reloadData(file);
						if (type === 'floor') reloadFloor(file);
						if (type === 'script') reloadScript(file);
					});
				}, 1000);
			}
		})();
	},
    "sample": function () {
		// // 以实现回退键功能为例子
		// // 注：默认情况 js 文件指的 labs 里的文件
		// // 第一步：在HTML中添加新增按钮
		// const rollback = document.createElement('img');
		// const img_toolbox = document.getElementById('img-toolbox')
		// rollback.setAttribute('class', 'tools');
		// rollback.setAttribute('id', 'img-rollback');
		// main.dom.toolBar.insertBefore(rollback, img_toolbox);

		// // 第二步：在main.js里面注册rollback的资源索引（需要修改./project/materials/icons.png，使用“常用工具”里的便捷PS工具即可）
		// // 因为是复写函数，所以我将这一步称之为————在main.js里注册资源
		// // 复制粘贴并修改main.js里的this.statusBar，函数的转发需要写成 core.xxx（什么是函数的转发？……）
		// core.statusBar.image = {
    //         floor: document.getElementById('img-floor'),
    //         name: document.getElementById('img-name'),
    //         lv: document.getElementById('img-lv'),
    //         hpmax: document.getElementById('img-hpmax'),
    //         hp: document.getElementById('img-hp'),
    //         mana: document.getElementById('img-mana'),
    //         atk: document.getElementById('img-atk'),
    //         def: document.getElementById('img-def'),
    //         mdef: document.getElementById('img-mdef'),
    //         money: document.getElementById('img-money'),
    //         exp: document.getElementById('img-exp'),
    //         up: document.getElementById('img-up'),
    //         skill: document.getElementById('img-skill'),
    //         book: document.getElementById('img-book'),
    //         fly: document.getElementById('img-fly'),
    //         toolbox: document.getElementById('img-toolbox'),
    //         keyboard: document.getElementById('img-keyboard'),
    //         shop: document.getElementById('img-shop'),
    //         save: document.getElementById('img-save'),
    //         load: document.getElementById('img-load'),
    //         settings: document.getElementById('img-settings'),
    //         btn1: document.getElementById('img-btn1'),
    //         btn2: document.getElementById('img-btn2'),
    //         btn3: document.getElementById('img-btn3'),
    //         btn4: document.getElementById('img-btn4'),
    //         btn5: document.getElementById('img-btn5'),
    //         btn6: document.getElementById('img-btn6'),
    //         btn7: document.getElementById('img-btn7'),
    //         btn8: document.getElementById('img-btn8'),
		// 				rollback: document.getElementById('img-rollback') //新增，还可以向后自定义添加
    //     },
		// 		// 'img-rollback'在./project/materials/icons.png，因此需要修改icons.png并注册
		// core.statusBar.icons = {
    //         floor: 0,
    //         name: null,
    //         lv: 1,
    //         hpmax: 2,
    //         hp: 3,
    //         atk: 4,
    //         def: 5,
    //         mdef: 6,
    //         money: 7,
    //         exp: 8,
    //         up: 9,
    //         book: 10,
    //         fly: 11,
    //         toolbox: 12,
    //         keyboard: 13,
    //         shop: 14,
    //         save: 15,
    //         load: 16,
    //         settings: 17,
    //         play: 18,
    //         pause: 19,
    //         stop: 20,
    //         speedDown: 21,
    //         speedUp: 22,
    //         rewind: 23,
    //         equipbox: 24,
    //         mana: 25,
    //         skill: 26,
    //         btn1: 27,
    //         btn2: 28,
    //         btn3: 29,
    //         btn4: 30,
    //         btn5: 31,
    //         btn6: 32,
    //         btn7: 33,
    //         btn8: 34,
		// 				rollback: 35 //同理新增
		// 			}

		// // 第三步：让 rollback 的图标显示在 toolBar
		// // 代码在 control.js 里，为什么不写成 core.xxx 了？因为这里写进control.js，而 control.js 系统会进行转发
		// control.prototype._updateStatusBar_setToolboxIcon = function () {
		// 	if (core.isReplaying()) {
		// 			core.statusBar.image.book.src = core.status.replay.pausing ? core.statusBar.icons.play.src : core.statusBar.icons.pause.src;
		// 			core.statusBar.image.book.style.opacity = 1;
		// 			core.statusBar.image.fly.src = core.statusBar.icons.stop.src;
		// 			core.statusBar.image.fly.style.opacity = 1;
		// 			core.statusBar.image.toolbox.src = core.statusBar.icons.rewind.src;
		// 			core.statusBar.image.keyboard.src = core.statusBar.icons.book.src;
		// 			core.statusBar.image.shop.src = core.statusBar.icons.floor.src;
		// 			core.statusBar.image.save.src = core.statusBar.icons.speedDown.src;
		// 			core.statusBar.image.save.style.opacity = 1;
		// 			core.statusBar.image.load.src = core.statusBar.icons.speedUp.src;
		// 			core.statusBar.image.settings.src = core.statusBar.icons.save.src;
		// 			core.statusBar.image.rollback.src = core.statusBar.icons.rollback.src; // 这里是录像时，暂且这样
		// 	}
		// 	else {
		// 			core.statusBar.image.book.src = core.statusBar.icons.book.src;
		// 			core.statusBar.image.book.style.opacity = core.hasItem('book') ? 1 : 0.3;
		// 			if (!core.flags.equipboxButton) {
		// 					core.statusBar.image.fly.src = core.statusBar.icons.fly.src;
		// 					core.statusBar.image.fly.style.opacity = core.hasItem('fly') ? 1 : 0.3;
		// 			}
		// 			else {
		// 					core.statusBar.image.fly.src = core.statusBar.icons.equipbox.src;
		// 					core.statusBar.image.fly.style.opacity = 1;
		// 			}
		// 			core.statusBar.image.toolbox.src = core.statusBar.icons.toolbox.src;
		// 			core.statusBar.image.keyboard.src = core.statusBar.icons.keyboard.src;
		// 			core.statusBar.image.shop.src = core.statusBar.icons.shop.src;
		// 			core.statusBar.image.save.src = core.statusBar.icons.save.src;
		// 			core.statusBar.image.save.style.opacity = core.hasFlag('__forbidSave__') ? 0.3 : 1;
		// 			core.statusBar.image.load.src = core.statusBar.icons.load.src;
		// 			core.statusBar.image.settings.src = core.statusBar.icons.settings.src;
		// 			core.statusBar.image.rollback.src = core.statusBar.icons.rollback.src; // 这里，将 rollback 链接到资源
		// 	}
		// }

		// // 第四步：点击 rollback 时自动读档（没错，回退的功能就是系统自带的自动读档功能，只是单独写出来后更方便写）
		// // 这一步其实是两步的合并，若在libs里修改，分别在events.j添加events.prototype.rollBack与在main.js里添加main.statusBar.image.rollback.onclick两个函数
    // core.statusBar.image.rollback.onclick = function(e) {
    //     e.stopPropagation();
		// 		if (core.isReplaying() || core.status.lockControl || core.isMoving()) return;
    //     if (main.core.isPlaying()) {
		// 			core.doSL("autoSave", "load") // doSL在control.js里实现，自己去看
    //     }
    // }
		
		// // 第五步：属于debug，因为初始进入游戏是没有自动存档的，而这时点击 rollback 就会……
		// // 不仅如此，初始状态下你会发现在拾取物品、对话后并没有自动存档，只有打怪后才会
		// // 进入游戏并自动存档（楼层属性-首次到达事件-自定义JS脚本 core.autosave(true);即可）
		// // 并为不同事件后添加自动存档
		// // 获得某个物品(在events.js，不在items.js)
		// events.prototype.getItem = function (id, num, x, y, isGentleClick, callback) {
		// 		if (num == null) num = 1;
		// 		var itemCls = core.material.items[id].cls;
		// 		core.autosave(true);
		// 		core.removeBlock(x, y);
		// 		core.items.getItemEffect(id, num);
		// 		var text = '获得 ' + core.material.items[id].name;
		// 		if (num > 1) text += "x" + num;
		// 		if (itemCls === 'items' && num == 1) text += core.items.getItemEffectTip(id);
		// 		core.drawTip(text, id);

		// 		// --- 首次获得道具的提示
		// 		if (!core.hasFlag("__itemHint__")) core.setFlag("__itemHint__", []);
		// 		var itemHint = core.getFlag("__itemHint__");
		// 		if (core.flags.itemFirstText && itemHint.indexOf(id) < 0 && itemCls != 'items') {
		// 				var hint = core.material.items[id].text || "该道具暂无描述";
		// 				try {
		// 						hint = core.replaceText(hint);
		// 				} catch (e) { }
		// 				if (!core.status.event.id || core.status.event.id == 'action') {
		// 						core.insertAction("\t[" + core.material.items[id].name + "," + id + "]" + hint + "\n"
		// 								+ (id.endsWith('Key') ? "（钥匙类道具，遇到对应的门时自动打开）"
		// 										: itemCls == 'tools' ? "（消耗类道具，请按T在道具栏使用）"
		// 												: itemCls == 'constants' ? "（永久类道具，请按T在道具栏使用）"
		// 														: itemCls == 'equips' ? "（装备类道具，请按Q在装备栏进行装备）" : ""));
		// 				}
		// 				itemHint.push(id);
		// 		}

		// 		this.afterGetItem(id, x, y, isGentleClick);
		// 		if (callback) callback();
		// }
		// // 使用道具后
		// items.prototype.useItem = function (itemId, noRoute, callback) {
		// 		if (!this.canUseItem(itemId)) {
		// 				if (callback) callback();
		// 				return;
		// 		}
		// 		if (noRoute) core.autosave(true);
		// 		else core.autosave(false);
		// 		// 执行道具效果
		// 		this._useItemEffect(itemId);
		// 		// 执行完毕
		// 		this._afterUseItem(itemId);
		// 		// 记录路线
		// 		if (!noRoute) core.status.route.push("item:" + itemId);
		// 		if (callback) callback();
		// }
		},
		"reLayout": function () {
			// 我的方向是先从重构页面布局开始（本人对样板布局有点不习惯，我打算自己写提升体验感）
			// 我打算把游戏界面改成左右边栏+顶部消息提示框+游戏界面，边栏中自定义各种区域
			// 原界面：
			// |-----------|-----------|
			// | statusBar |					 |
			// |-----------| gameGroup |
			// |  toolBar  |					 |
			// |-----------|-----------|
			// 重构界面：
			// 竖屏：（itemsBox与equipsBox在toolBar里）
			// |--------------|--------|
			// |   statusBar  |skillBar|
			// |--------------|--------|
			// |      messageBox       |
			// |-----------------------|
			// |											 |
			// |									 		 |
			// |				gameDraw       |
			// |											 |
			// |											 |
			// |-----------------------|
			// |				toolBar				 |
			// |-----------------------|
			// 横屏：
			// |-----------|-----------|-----------|
			// |     		    messageBox      	     |
			// |-----------|-----------|-----------|
			// | statusBar |					 |  equipBar |
			// |-----------| gameDraw  |  itemBar  |
			// | skillBar  |					 |  toolBar  |
			// |-----------|-----------|-----------|

			// 关于界面的说明：
			// 我们知道游戏开始时会进行初始化，其中包括control.js中的resize函数调整界面布局
			// 因此我们应该知道程序何时调用resize，而具体某个块儿当执行resize时，我们要判断是否调用_update函数（优化没必要的运行）

			// 修改HTML
			// 我们希望这一步程序只执行一次，但又需要每次resize时判断core.domStyle.isVertical
			// 因此我们需要把这段代码封装到一个函数而不是直接暴露，当初始化或者需要resize时判断core.domStyle.isVertical并调用该函数
			// 关于return isVertical的作用后面讲
			let layoutList = ['statusBar', 'toolBar'];
			this.reLayout = function (isVertical) {
				if (isVertical == core.domStyle.isVertical) return isVertical;
				// console.log(isVertical);
				isVertical = core.domStyle.isVertical;
				// console.log(isVertical);
				// 每次重新布局先清除原来布局
				layoutList.forEach(id => {
					if (['gameView', 'gameDraw'].includes(id)) return;
					document.getElementById(id).remove();
				});
				// console.log(layoutList);
				const gameGroup = core.dom.gameGroup;
				if (isVertical) {
					// console.log('test2');
					layoutList = ['statusBar', 'skillBar', 'messageBox', 'gameDraw', 'toolBar'];
					layoutList.forEach(id => {
						if (id == 'gameDraw') return;
						const div = document.createElement('div');
						div.id = id;
						gameGroup.appendChild(div);
						core.dom[id] = document.getElementById(id);
					})
					return isVertical
					// 后面再写
				} else {
					// console.log('test1');
					// 整体布局
					layoutList = ['messageBox', 'leftBar', 'gameView', 'rightBar'];
					const leftBarList = ['statusBar', 'toolBar'];
					const rightBarList = ['equipBar', 'itemBar', 'skillBar']
					layoutList.forEach(i => {
						const div = document.createElement('div');
						div.id = i;
						gameGroup.appendChild(div);
						switch (i) {
							case 'messageBox':
								const messageBox = document.getElementById(i);
								core.dom[i] = messageBox;
								break;
							case 'gameView':
								document.getElementById(i).replaceWith(core.dom.gameDraw);
								break;
							case 'leftBar':
								leftBarList.forEach(id => {
									const div = document.createElement('div');
									div.id = id;
									document.getElementById(i).appendChild(div);
									core.dom[id] = document.getElementById(id);
								});
								break;
							case 'rightBar':
								rightBarList.forEach(id => {
									const div = document.createElement('div');
									div.id = id;
									document.getElementById(i).appendChild(div);
									core.dom[id] = document.getElementById(id);
								});
								break;
						}
					});
					////// statusBar //////
					const statusBar = core.dom.statusBar;
					// const statusList = ['floor', 'name', 'lv', 'hpmax', 'hp', 'mana', 'atk', 'def', 'mdef', 'money', 'exp', 'buffs', 'debuffs', 'keys'];
					// 原来是直接写的statusList，但这样写就意味着statusList只在该函数中调用，事实上我后面还可能用到，而且这么写似乎有的笨重
					// 所以，我打算写进project/data.js中，但如何调用呢？那就需要在libs/data.js中注册
					// 之后如果需要修改editor，也可以直接调用，后续增删改操作也更方便，这种把数据解耦出来很符合封装思维
					const statusList = core.data.statuses.kinds;
					const keyList = core.data.statuses.keys;
					statusList.forEach(id => {
						const div = document.createElement('div');
						div.className = 'status';
						div.id = id;
						if (id == 'buffs') {
							Object.assign(div.style, {
								display: 'grid',
								gridTemplateColumns: 'repeat(3, 1fr)'
							});
							for (i = 0; i < 3; i++) {
								const innerDiv = document.createElement('div');
								innerDiv.className = 'buffsBox';
								innerDiv.id = `buff${i+1}`;
								div.appendChild(innerDiv);
							};
							core.dom.buffsBox = document.getElementsByClassName('buffsBox');
						} else if (id == 'debuffs') {
							Object.assign(div.style, {
								display: 'grid',
								gridTemplateColumns: 'repeat(3, 1fr)'
							});
							for (i = 0; i < 3; i++) {
								const innerDiv = document.createElement('div');
								innerDiv.className = 'debuffsBox';
								innerDiv.id = `debuff${i+1}`;
								div.appendChild(innerDiv);
							};
							core.dom.debuffsBox = document.getElementsByClassName('debuffsBox');
						} else if (id == 'keys') {
							Object.assign(div.style, {
								display: 'grid',
								gridTemplateColumns: '1fr 1fr 1fr',
								gridTemplateRows: '1fr 1fr',
							});
							for (i = 0; i < keyList.length * 2; i++) {
								if (i < keyList.length) {
									const label = document.createElement('label');
									label.className = 'keyKinds';
									label.id = keyList[i];
									div.appendChild(label); 
								} else { // 钥匙icon
									const img = document.createElement('img');
									img.className = 'keyIcons';
									img.id = `img-${keyList[i]}`;
									div.appendChild(img);
								};
								core.dom.keyKinds = document.getElementsByClassName('keyKinds');
								core.dom.keyIcons = document.getElementsByClassName('keyIcons');
							}
						} else {
							Object.assign(div.style, {
								display: 'grid',
								gridTemplateColumns: '1fr 2fr',
							});
							for (i = 0; i < 2; i++) {
								if (i == 0) {
									const img = document.createElement('img');
									img.id = `img-${div.id}`;
									div.appendChild(img);
								} else {
									const label = document.createElement('label');
									label.id = `label-${div.id}`;
									div.appendChild(label);
								}
							}
						}
						statusBar.appendChild(div);
					});
					core.dom.status = document.getElementsByClassName('status');
					////// toolBar //////
					// 我将怪物手册、楼传等需要获取的归到之后的itemBar里，toolBox（背包）外显为equipBar与itemBar
					const toolBar = core.dom.toolBar;
					Object.assign(toolBar.style, {
						display: 'grid',
						gridTemplateRows: '1fr 1fr',
						gridTemplateColumns: 'repeat(4, 1fr)',
					});
					const toolsList = core.data.tools.kinds;
					toolsList.forEach(id => {
						const img = document.createElement('img');
						img.id = id;
						img.className = 'tools';
						toolBar.appendChild(img);
					});
					core.dom.tools = document.getElementsByClassName('tools');
					////// equipBar //////
					const equipBar = core.dom.equipBar;
					Object.assign(equipBar.style, {
						display: 'grid',
						gridTemplateColumns: '2fr 1fr',
						gridTemplateRows: '1fr 1fr',
					});
					const equipList = ['weaponText', 'weaponIcon', 'shieldText', 'shieldIcon']
					equipList.forEach(id => {
						if (['weaponIcon', 'shielIcon'].includes(id)) {
							const img = document.createElement('img');
							img.className = 'equipIcons';
							img.id = id;
							equipBar.appendChild(img);
						} else {
							const label = document.createElement('label');
							label.className = 'equipTexts';
							label.id = id;
							equipBar.appendChild(label);
						};
					});
					core.dom.equipIcons = document.getElementsByClassName('equipIcons');
					core.dom.equipTexts = document.getElementsByClassName('equipTexts');
					////// itemBar //////
					const itemBar = core.dom.itemBar;
					const cols = 3, rows = 5;
					Object.assign(itemBar.style, {
						display: 'grid',
						gridTemplateColumns: `repeat(${cols}, 1fr)`,
						gridTemplateRows: `repeat(${rows}, 1fr)`,
					});
					for (i = 0; i < cols * rows; i++) {
						const div = document.createElement('div');
						div.className = 'itemsBox';
						itemBar.appendChild(div);
					};
					core.dom.itemsBox = document.getElementsByClassName('itemsBox');
					////// skillBar //////
					const skillBar = core.dom.skillBar;
					Object.assign(skillBar.style, {
						display: 'grid',
						gridTemplateColumns: '1fr 1fr',
						gridTemplateRows: '1fr 1fr',
					});
					for (i = 0; i < 4; i++) {
						const div = document.createElement('div');
						if (i < 3) {
							Object.assign(div.style, {
								display: 'grid',
								gridTemplateColumns: '1fr 2fr',
							});
							for (j = 0; j < 2; j++) {
								if (j == 0) {
									const img = document.createElement('img');
									img.className = 'skillIcons';
									img.id = `img-skill_${i + 1}`;
									div.appendChild(img);
								} else {
									const label = document.createElement('label');
									label.className = 'skillLabels';
									label.id = `label-skill${i + 1}`;
									div.appendChild(label);
								}
							}
							core.dom.skillIcons = document.getElementsByClassName('skillIcons');
							core.dom.skillLabels = document.getElementsByClassName('skillLabels');
						} else {
							const img = document.createElement('img');
							img.id = 'skillShop';
							core.dom.skillShop = document.getElementById('skillShop');
						}
						skillBar.appendChild(div);
					};
					return isVertical;
				};
			}
		},
		"reSize": function () {
			// 接下来开始调整大小、位置与缩放
			// 基础常量，虽然不改，但写出来更直观，逻辑清晰
			core.__SIZE__ = 13;
			core.__PIXELS__ = core.__SIZE__ * 32;
			core.__HALF_SIZE__ = Math.floor(core.__SIZE__ / 2);
			core._WIDTH_ = core._HEIGHT_ = core.__SIZE__;
			core._PX_ = core._PY_ = core.__PIXELS__;
			core._HALF_WIDTH_ = core._HALF_HEIGHT_ = core.__HALF_SIZE__;
			// 集中存放一些常量，方便之后微调
			const CONTENTS = {
				BORDER: 2, // 边距
				GAP: 1, // grid布局中的gap
				// 我用不到这俩，但还是写出来，需要再说
				TOPBOX_HEIGHT: core.__PIXELS__ * 0.05,
				GAMEVIEW_SIZE: core.__PIXELS__,
				BAR_WIDTH: core.__PIXELS__ * 0.32,
				// 如有需要，自定义左右边栏宽度
				// LEFTBAR_WIDTH: core.__PIXELS__ * 0.3,
				// RIGHTBAR_WIDTH: core.__PIXELS__ * 0.3, 
				// 自定义各板块高度
				STATUSBAR_HEIGHT: core.__PIXELS__ * 0.8,
				TOOLBAR_HEIGHT: core.__PIXELS__ * 0.2,
				EQUIPBAR_HEIGHT: core.__PIXELS__ * 0.25,
				ITEMBAR_HEIGHT: core.__PIXELS__ * 0.5,
				SKILLBAR_HEIGHT: core.__PIXELS__  * 0.25, // 之所以不用grid布局这些，是因为我需要根据core.__PIXELS__确定总宽高
				// 自定义背景（我这里使用统一背景）：
				UNIFY_BACKGROUND: "url(project/materials/ground.png) repeat",
				// 缩放比
				SCALES_LIST: [1, 1.25, 1.5],
				// 其他……如有需要自行设置并调整
			};
			// 竖屏
			const VERTICAL_CONTENTS = {
				UPBAR_HEIGHT: core.__PIXELS__ * 0.3,
				DOWNBAR_HEIGHT: core.__PIXELS__ * 0.1,
				MESSAGEBOX_HEIGHT: core.__PIXELS__ * 0.06,
				STATUSBAR_WIDTH: core.__PIXELS__ * 0.8,
				SKILLBAR_WIDTH: core.__PIXELS__ * 0.2,
			};
			// 覆写resize
			// 游戏窗口每次缩放都会执行一次该函数
			let preIsVertical;
			control.prototype.resize = function () {
				if (main.mode == 'editor') return;
				const clientWidth = main.dom.body.clientWidth, clientHeight = main.dom.body.clientHeight;
				const BAR_WIDTH = CONTENTS.BAR_WIDTH;
				const MESSAGEBOX_HEIGHT = CONTENTS.TOPBOX_HEIGHT;
				const SCALES_LIST = CONTENTS.SCALES_LIST;
				const HORIZONTAL_TOTALWIDTH = core.__PIXELS__ + 2 * BAR_WIDTH ;
				const HORIZONTAL_TOTALHEIGHT = core.__PIXELS__ + MESSAGEBOX_HEIGHT;
				const VERTICAL_TOTALWIDTH = core.__PIXELS__ ;
				const VERTICAL_TOTALHEIGHT = core.__PIXELS__  + VERTICAL_CONTENTS.MESSAGEBOX_HEIGHT + VERTICAL_CONTENTS.UPBAR_HEIGHT + VERTICAL_CONTENTS.DOWNBAR_HEIGHT
				// 处理缩放
				const horizontalMaxRatio = clientWidth / HORIZONTAL_TOTALWIDTH; 
				let scale;
				if (clientWidth >= HORIZONTAL_TOTALWIDTH || (clientWidth > clientHeight && horizontalMaxRatio < 1)) {
					// 横屏
					core.domStyle.isVertical = false;
					core.domStyle.availableScale = [];
					SCALES_LIST.forEach(function (v) {
						if (clientWidth >= v * HORIZONTAL_TOTALWIDTH && horizontalMaxRatio >= v) {
								core.domStyle.availableScale.push(v);
								scale = v
						}
					}); 
					if (core.domStyle.availableScale.indexOf(core.domStyle.scale) < 0) {
							core.domStyle.scale = Math.min(1, horizontalMaxRatio);
					}
				}
				else {
					// 竖屏
					core.domStyle.isVertical = true;
					scale = Math.min(1, clientWidth / VERTICAL_TOTALWIDTH);  // 竖屏缩放最大为1
				}
				core.domStyle.scale = scale; // 这样就可以动态缩放了（之前只能缩不能放）

				core.domStyle.isVertical = (clientWidth > HORIZONTAL_TOTALWIDTH) ? false : true; // 上面定义了逻辑，现在判断横屏还是竖屏
				let totalWidth, totalHeight;
				if (core.domStyle.isVertical) {
					totalWidthScaled = VERTICAL_TOTALWIDTH * core.domStyle.scale;
					totalHeightScaled = VERTICAL_TOTALHEIGHT * core.domStyle.scale;
				} else {
					totalWidthScaled = HORIZONTAL_TOTALWIDTH * core.domStyle.scale;
					totalHeightScaled = HORIZONTAL_TOTALHEIGHT * core.domStyle.scale;
				}
				preIsVertical = core.reLayout(preIsVertical);
				// 说明：我们不希望每缩放一次就执行一次reLayout，因此在reLayout中加入一行判断 if (isVertical == core.domStyle.isVertical) return isVertical;
				// 逻辑为当上一次的core.domStyle.isVertical与这一次的相等时return，
				// 为了实现这个逻辑，我们需要一个存放上一次core.domStyle.isVertical的变量，这个变量必须在resize之外，不然每次执行完resize就会释放掉，
				// 第一次preIsVertical为undefined，执行并完成初始化使preIsVertical = core.domStyle.isVertical，
				// 之后，如果core.domStyle.isVertical没有发生变化，二者相等，直接return
				// 如果发生变化，执行reLayout并返回新的新的isVertical到preIsVertical，可在reLayout中取消注释进行调试
				// 其实就是old -> new; if (old == new) return; else old = new

				let statusDisplayArr = this._shouldDisplayStatus(), rows = statusDisplayArr.length; // 判断状态栏显示数量

				const obj = {
					clientWidth: clientWidth,
					clientHeight: clientHeight,
					barWidthScaled: BAR_WIDTH * core.domStyle.scale,
					messageBoxHeightScaled: MESSAGEBOX_HEIGHT * core.domStyle.scale,
					// ...水平
					statusBarHeightScaled: CONTENTS.STATUSBAR_HEIGHT * core.domStyle.scale,
					toolBarHeightScaled: CONTENTS.TOOLBAR_HEIGHT * core.domStyle.scale,
					equipBarHeightScaled: CONTENTS.EQUIPBAR_HEIGHT * core.domStyle.scale,
					itemBarHeightScaled: CONTENTS.ITEMBAR_HEIGHT * core.domStyle.scale,
					skillBarHeightScaled: CONTENTS.SKILLBAR_HEIGHT * core.domStyle.scale,
					// ...垂直
					V_UP_HEIGHT: VERTICAL_CONTENTS.UPBAR_HEIGHT * core.domStyle.scale,
					V_DOWN_HEIGHT: VERTICAL_CONTENTS.DOWNBAR_HEIGHT * core.domStyle.scale,
					V_MESSAGE_HEIGHT: VERTICAL_CONTENTS.MESSAGEBOX_HEIGHT * core.domStyle.scale,
					V_STATUS_WIDTH: VERTICAL_CONTENTS.STATUSBAR_WIDTH * core.domStyle.scale,
					V_SKILL_WIDTH: VERTICAL_CONTENTS.SKILLBAR_WIDTH * core.domStyle.scale,
					// ...总宽高
					totalWidthScaled: totalWidthScaled,
					totalHeightScaled: totalHeightScaled,
					// ...其它
					unifyBackGround: CONTENTS.UNIFY_BACKGROUND,
					statusDisplayArr: statusDisplayArr,
					rows: rows,
					statusBarSize: CONTENTS.STATUSBAR_HEIGHT / 32
					
				};
				// 所有覆写与新添的_resize_函数要在这里调用，且把control.js中相关注册注释掉（或者把下列函数直接写进control.js中）
				this._doResize(obj);
				this._resize_gameGroup(obj); 
				this._resize_canvas(obj);
				this._resize_messageBox(obj);
				this._resize_statusBar(obj);
				this._resize_skillBar(obj);
				this._resize_equipBar(obj);
				this._resize_itemBar(obj);
				this._resize_toolBar(obj);
				this._resize_status(obj);
				this._resize_tools(obj);
				this._resize_equips(obj);
				this._resize_items(obj);
				this._resize_skills(obj);
				// 需要更新内容的函数的写在这里
				core.updateStatusBar();
			}
		// gameGroup
		control.prototype._resize_gameGroup = function (obj) {
			const startBackground = core.domStyle.isVertical ? (main.styles.startVerticalBackground || main.styles.startBackground) : main.styles.startBackground;
			if (main.dom.startBackground.getAttribute('__src__') != startBackground) {
					main.dom.startBackground.setAttribute('__src__', startBackground);
					main.dom.startBackground.src = startBackground;
			}
			const gameGroup = core.dom.gameGroup;
			gameGroup.style.width = obj.totalWidthScaled + "px";
			gameGroup.style.height = obj.totalHeightScaled + "px";
			gameGroup.style.left = (obj.clientWidth - obj.totalWidthScaled) / 2 + "px";
			gameGroup.style.top = (obj.clientHeight - obj.totalHeightScaled) / 2 + "px";
			// floorMsgGroup
			const floorMsgGroup = core.dom.floorMsgGroup;
			floorMsgGroup.style = "background-color: black; color: white";
			floorMsgGroup.style.width = core.__PIXELS__ * core.domStyle.scale + "px";
			floorMsgGroup.style.height = core.__PIXELS__ * core.domStyle.scale + "px";
			floorMsgGroup.style.fontSize = 16 * core.domStyle.scale + "px";
			if (core.domStyle.isVertical) {
				floorMsgGroup.style.top = obj.V_UP_HEIGHT + obj.V_MESSAGE_HEIGHT+ 'px';
				floorMsgGroup.style.left = 0;
			} else {
				floorMsgGroup.style.top = obj.messageBoxHeightScaled + 'px';
				floorMsgGroup.style.left = obj.barWidthScaled + 'px';
			}
			// startPanel
			core.dom.startPanel.style.fontSize = 16 * core.domStyle.scale + "px";
			// musicBtn
			if (core.domStyle.isVertical || core.domStyle.scale < 1) {
					core.dom.musicBtn.style.right = core.dom.musicBtn.style.bottom = "3px";
			}
			else {
					core.dom.musicBtn.style.right = (obj.clientWidth - obj.totalWidthScaled) / 2 + "px";
					core.dom.musicBtn.style.bottom = (obj.clientHeight - obj.totalHeightScaled) / 2 - 27 + "px";
			}
		}
		// messageBox
		control.prototype._resize_messageBox = function (obj) {
				const messageBox = core.dom.messageBox;
				if (core.domStyle.isVertical) {
					messageBox.style.width = obj.totalWidthScaled + "px";
					messageBox.style.height = obj.V_MESSAGE_HEIGHT + 'px';
					messageBox.style.top = obj.V_UP_HEIGHT + 'px';
					messageBox.style.background = obj.unifyBackGround;
				} else {
					messageBox.style.width = obj.totalWidthScaled + "px";
					messageBox.style.height = obj.messageBoxHeightScaled  + "px";
					messageBox.style.top = 0;
					messageBox.style.background = 'black';
				}
				messageBox.style.fontSize = 16 * core.domStyle.scale + "px";
				messageBox.style.display = 'block';
				messageBox.style.position = 'absolute';
				
		}
		// canvas（gameDraw）
		control.prototype._resize_canvas = function (obj) {
			const innerSize = (core.__PIXELS__ * core.domStyle.scale) + "px";
			if (!core.isPlaying()) {
				for (let i = 0; i < core.dom.gameCanvas.length; ++i) {
						const ctx = core.dom.gameCanvas[i].getContext('2d');
						core.resizeCanvas(ctx, core._PX_, core._PY_);
						core.dom.gameCanvas[i].style.width = core.dom.gameCanvas[i].style.height = innerSize;
				}
			} else {
				requestAnimationFrame(function () {
						for (let i = 0; i < core.dom.gameCanvas.length; ++i) {
								core.dom.gameCanvas[i].style.width = core.dom.gameCanvas[i].style.height = innerSize;
						}
				});
			}
			core.dom.gif.style.width = core.dom.gif.style.height = innerSize;
			core.dom.gif2.style.width = core.dom.gif2.style.height = innerSize;
			core.dom.gameDraw.style.width = core.dom.gameDraw.style.height = innerSize;
			
			if (core.domStyle.isVertical) {
				core.dom.gameDraw.style.top = (obj.V_UP_HEIGHT + obj.V_MESSAGE_HEIGHT) + 'px';
				core.dom.gameDraw.style.left = 0;
			} else {
				core.dom.gameDraw.style.top = '';
				core.dom.gameDraw.style.bottom = 0;
				core.dom.gameDraw.style.left = obj.barWidthScaled + 'px';
			}
			
			// resize bigmap
			core.bigmap.canvas.forEach(function (cn) {
				var ratio = core.canvas[cn].canvas.hasAttribute('isHD') ? core.domStyle.ratio : 1;
				core.canvas[cn].canvas.style.width = core.canvas[cn].canvas.width / ratio * core.domStyle.scale + "px";
				core.canvas[cn].canvas.style.height = core.canvas[cn].canvas.height / ratio * core.domStyle.scale + "px";
			});
			// resize dynamic canvas
			if (!core.isPlaying()) {
				for (var name in core.dymCanvas) {
					var ctx = core.dymCanvas[name], canvas = ctx.canvas;
					// core.maps._setHDCanvasSize(ctx, parseFloat(canvas.getAttribute('_width')), parseFloat(canvas.getAttribute('_height')));
					canvas.style.left = parseFloat(canvas.getAttribute("_left")) * core.domStyle.scale + "px";
					canvas.style.top = parseFloat(canvas.getAttribute("_top")) * core.domStyle.scale + "px";
					var scale = canvas.getAttribute('_scale') || 1;
					core.resizeCanvas(canvas, canvas.width * scale / core.domStyle.scale, canvas.height * scale / core.domStyle.scale);
				}
			} else {
				for (var name in core.dymCanvas) {
					var ctx = core.dymCanvas[name], canvas = ctx.canvas;
					core.resizeCanvas(ctx, parseFloat(canvas.getAttribute("_width")), parseFloat(canvas.getAttribute("_height")))
					canvas.style.left = parseFloat(canvas.getAttribute("_left")) * core.domStyle.scale + "px";
					canvas.style.top = parseFloat(canvas.getAttribute("_top")) * core.domStyle.scale + "px";
				}
			}
			// resize next
			main.dom.next.style.width = main.dom.next.style.height = 5 * core.domStyle.scale + "px";
			main.dom.next.style.borderBottomWidth = main.dom.next.style.borderRightWidth = 4 * core.domStyle.scale + "px";
		}
		// statusBar
		control.prototype._resize_statusBar = function (obj) {
			const statusBar = core.dom.statusBar;
			if (core.domStyle.isVertical) {
				statusBar.style.width = obj.V_STATUS_WIDTH + 'px';
				statusBar.style.height = obj.V_UP_HEIGHT + 'px';
				statusBar.style.top = 0;
				statusBar.style.background = obj.unifyBackGround
			} else {
				statusBar.style.width = obj.barWidthScaled + 'px';
				statusBar.style.height = obj.statusBarHeightScaled + 'px';
				statusBar.style.top = obj.messageBoxHeightScaled + 'px';
				statusBar.style.background = obj.unifyBackGround
			}
			statusBar.style.display = 'block';
			statusBar.style.position = 'absolute';
		}
		// toolBar
		control.prototype._resize_toolBar = function (obj) {
			const toolBar = core.dom.toolBar;
			if (core.domStyle.isVertical) {
				toolBar.style.width = obj.totalWidthScaled + 'px';
				toolBar.style.height = obj.V_DOWN_HEIGHT + 'px';
				toolBar.style.bottom = 0;
				toolBar.style.top = '';
				toolBar.style.left = 0;
				toolBar.style.background = obj.unifyBackGround
			} else {
				toolBar.style.width = obj.barWidthScaled + 'px';
				toolBar.style.height = obj.toolBarHeightScaled + 'px';
				toolBar.style.bottom = 0;
				toolBar.style.top = '';
				toolBar.style.left = '';
				toolBar.style.background = obj.unifyBackGround
			}
			toolBar.style.display = 'block';
			toolBar.style.position = 'absolute';
		}
		// equipBar
		control.prototype._resize_equipBar = function (obj) {
			const equipBar = core.dom.equipBar;
			if (core.domStyle.isVertical) {
				return;
			} else {
				equipBar.style.width = obj.barWidthScaled + 'px';
				equipBar.style.height = obj.equipBarHeightScaled + 'px';
				equipBar.style.top = obj.messageBoxHeightScaled + 'px';
				equipBar.style.right = 0;
				equipBar.style.background = obj.unifyBackGround
			}
			equipBar.style.display = 'block';
			equipBar.style.position = 'absolute';
		}
		// itemBar
		control.prototype._resize_itemBar = function (obj) {
			const itemBar = core.dom.itemBar;
			if (core.domStyle.isVertical) {
				return;
			} else {
				itemBar.style.width = obj.barWidthScaled + 'px';
				itemBar.style.height = obj.itemBarHeightScaled + 'px';
				itemBar.style.top = obj.messageBoxHeightScaled + obj.equipBarHeightScaled + 'px';
				itemBar.style.right = 0;
				itemBar.style.left = '';
				itemBar.style.background = obj.unifyBackGround
			}
			itemBar.style.display = 'block';
			itemBar.style.position = 'absolute';
		}
		// skillBar
		control.prototype._resize_skillBar = function (obj) {
			const skillBar = core.dom.skillBar;
			if (core.domStyle.isVertical) {
				skillBar.style.width = obj.V_SKILL_WIDTH + 'px';
				skillBar.style.height = obj.V_UP_HEIGHT + 'px';
				skillBar.style.right = 0;
				skillBar.style.left = ''; 
				skillBar.style.top = 0;
				skillBar.style.background = obj.unifyBackGround
			} else {
				skillBar.style.width = obj.barWidthScaled + 'px';
				skillBar.style.height = obj.skillBarHeightScaled + 'px';
				skillBar.style.left = '';
				skillBar.style.right = 0;
				skillBar.style.top = '';
				skillBar.style.bottom = 0;
				skillBar.style.background = obj.unifyBackGround
			}
			skillBar.style.display = 'block';
			skillBar.style.position = 'absolute';
		}
		// 现在区域布局ok了，但你发现你的鼠标按下时错位了对吧
		// 先理解逻辑，从事件 e 开始：
		// (e) -> (e.clientX, e.clientY) -> _getClickLoc() -> loc -> onclick() -> ondown()（换皮，目的是注册为事件函数，成为 actions 的一员）,
		// 也就意味着现在有了该事件函数与该事件的参数 -> doRegisteredAction(action) 将该事件函数传入 doFunc() 中并转换后调用 apply(func, argum...)
		// func就是该函数，argum就是该事件的参数(loc)，返回true，直接执行该函数 
		// 处理“鼠标点击”事件的函数为main.js中的onmousedown()，处理获取与解析loc的函数为action中的_getClickLoc()，而从注册该事件到执行封装在ondown()
		// 所以我要改的是_getClickLoc()
		actions.prototype._getClickLoc = function (x, y) {
				let reLoc = { 'x': 0, 'y': 0 };
				let size = 32 * core.domStyle.scale;

				if (core.domStyle.isVertical) {
						reLoc.x = 3;
						reLoc.y = core.dom.statusBar.offsetHeight + core.dom.messageBox.offsetHeight + 3;
				}
				else {
						reLoc.x = core.dom.statusBar.offsetWidth + 3;
						reLoc.y = core.dom.messageBox.offsetHeight + 3;
				}
				const left = core.dom.gameGroup.offsetLeft + reLoc.x;
				const top = core.dom.gameGroup.offsetTop + reLoc.y;
				const loc = { 'x': Math.max(x - left, 0), 'y': Math.max(y - top, 0), 'size': size };
				return loc;
		};
		// status
		control.prototype._resize_status = function (obj) {
			const statusList = core.data.statuses.kinds;
			let statusHeight = Math.floor(obj.statusBarSize) / obj.rows * 32 * core.domStyle.scale * 0.8;
			// console.log(obj.statusDisplayArr);
			statusList.forEach(id => {
				let div = document.getElementById(id);
				div.style.maxWidth = obj.barWidthScaled * 0.9 + 'px';
				div.style.height = statusHeight + 'px';
				// style.display = 'block';
				div.style.display = obj.statusDisplayArr.indexOf(id) < 0 ? 'none' : 'block';
				if (id == 'buffs') {
					let buffsBox = core.dom.buffsBox;
					for (i = 0; i < buffsBox.length; i++) {
						let innerStyle = buffsBox[i].style;
						innerStyle.margin = 0.1 * statusHeight + 'px';
					}
				} else if (id == 'debuffs') {
					let debuffsBox = core.dom.debuffsBox;
					for (i = 0; i < debuffsBox.length; i++) {
						let innerStyle = debuffsBox[i].style;
						innerStyle.margin = 0.1 * statusHeight + 'px';
					}
				} else if (id == 'keys') {
					div.style.height = 2 * statusHeight + 'px';
					let keyKinds = core.dom.keyKinds;
					for (i = 0; i < keyKinds.length; i++) {
						let labelStyle = keyKinds[i].style;
						labelStyle.margin = 0.1 * statusHeight + 'px';
						labelStyle.color = 'white';
						labelStyle.fontSize = '0.75em'
					}
				} else {
					for (i = 0; i < 2; i++) {
						let img = document.getElementById(`img-${div.id}`),
						label = document.getElementById(`label-${div.id}`);
						label.style.height = 0.8 * statusHeight + 'px';
					}
				}
			})
		};
		// 需要显示的状态
		control.prototype._shouldDisplayStatus = function (id) {
			if (id == null) {
					let toDraw = [], status = core.dom.status;
					for (i = 0; i < status.length; ++i) {
							let dom = core.dom.status[i], id = dom.id;
							if (!this._shouldDisplayStatus(id)) continue;
							toDraw.push(id);
					}
					return toDraw;
			}
			let obj = {};
			core.flags.statusBarItems.forEach(function (v) { obj[v] = true; })
			switch (id) {
					case 'floor': return obj.enableFloor;
					case 'name': return obj.enableName;
					case 'lv': return obj.enableLv;
					case 'hp': return obj.enableHP;
					case 'hpmax': return obj.enableHPMax;
					case 'mana': return obj.enableMana;
					case 'atk': return obj.enableAtk;
					case 'def': return obj.enableDef;
					case 'mdef': return obj.enableMDef;
					case 'money': return obj.enableMoney;
					case 'exp': return obj.enableExp && !obj.levelUpLeftMode;
					case 'up': return obj.enableLevelUp;
					case 'skill': return obj.enableSkill;
					case 'key': return obj.enableKeys;
					case 'pzf': return obj.enablePZF;
					case 'debuff': return obj.enableDebuff;
					default: return true;
			}
		};
		control.prototype._resize_tools = function (obj) {
			let toolsHeight = obj.toolBarHeightScaled * 0.5 * 0.8;
			for (i = 0; i < core.dom.tools.length; ++i) {
					let style = core.dom.tools[i].style;
					style.height = toolsHeight + "px";
					style.marginTop = 3 * core.domStyle.scale + "px"
			}
		};
		control.prototype._resize_equips = function(obj) {
			let equipsHeight = obj.equipBarHeightScaled * 0.5 * 0.8;
			for (i = 0; i < core.dom.equipTexts.length; ++i) {
					let style = core.dom.equipTexts[i].style;
					style.height = equipsHeight + "px";
					style.marginTop = 3 * core.domStyle.scale + "px"
			}
		};
		control.prototype._resize_items = function(obj) {};
		control.prototype._resize_skills = function(obj) {};
	},
}