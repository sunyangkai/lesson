const fs = require('fs');
const path = require('path');
const xlsx = require('xlsx');

// 设置输入输出目录
const inputDir = path.join(__dirname, 'input/data');
const outputDir = path.join(__dirname, 'output');

// 创建输出目录
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
}

// 获取所有xlsx文件
const xlsxFiles = fs.readdirSync(inputDir)
    .filter(file => path.extname(file) === '.xlsx');

const jsonData = {};
const keyJsonData = {}
xlsxFiles.forEach(file => {
    const filePath = path.join(inputDir, file);
    if (filePath.includes('包2-1') || true) {
         try {
            // 读取xlsx文件
            const workbook = xlsx.readFile(filePath);
            const filename = path.basename(file, '.xlsx');
            // 遍历所有工作表
            Object.keys(workbook.Sheets).forEach(sheetName => {
                // 将工作表转换为JSON格式（一行一个对象）
                const sheetRows = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);
                sheetRows.forEach((row, index) => {
                    if (!row['__EMPTY'] && sheetRows[index - 1]['__EMPTY']) {
                        combineObject(sheetRows[index - 1], row);
                    }
                });
                if (filePath.includes('包2-1')) {
                    console.log(sheetRows.slice(0, 3))
                }
                console.log(sheetRows.slice(0, 3))
                jsonData[filename] = {
                    head: {
                        theme: sheetRows[1]['__EMPTY_1'], // 课程方向和名称
                        packageName: sheetRows[1]['__EMPTY'], // 采购包编号及名称
                        packageNo: filename.match(/包\d+(?:-\d+)?/)[0], // 采购包编号
                    },
                    rows: sheetRows.filter((row, index) => row['__EMPTY'] && index > 2)
                };
                keyJsonData[filename] = {
                    head: {
                        theme: sheetRows[1]['__EMPTY_1'], // 课程方向和名称
                        packageName: sheetRows[1]['__EMPTY'], // 采购包编号及名称
                        packageNo: filename.match(/包\d+(?:-\d+)?/)[0], // 采购包编号
                    },
                    rows: sheetRows.filter((row, index) => row['__EMPTY'] && index > 2).map(row => ({
                        '主题': row['__EMPTY'],
                        '针对人员': row['__EMPTY_2'],
                        '内容': row['__EMPTY_3'] + row['__EMPTY_4'] +  row['__EMPTY_5'] + row['__EMPTY_6'],
                        '讲师':  Array.isArray(row['__EMPTY_7']) ? row['__EMPTY_7'].join('、') : row['__EMPTY_7'],
                    }))
                };
            });
            // 写入JSON文件
        } catch (error) {
            console.error(`Error processing ${file}:`, error.message);
        }
    }
});
fs.writeFileSync(path.join(outputDir, '汇总数据.json'), JSON.stringify(jsonData, null, 2), 'utf8');
fs.writeFileSync(path.join(outputDir, '核心汇总数据.json'), JSON.stringify(keyJsonData, null, 2), 'utf8');


generateNewData(jsonData);
function combineObject(obj1, obj2) {
   const keys1 = Object.keys(obj1);
   const keys2 = Object.keys(obj2);
   keys2.forEach(key => {
    if (keys1.includes(key) && key !== '培训方案大纲信息汇总表') { // 舍去 备注。序号只需要数字
        obj1[key] = Array.isArray(obj1[key]) ? [...obj1[key], obj2[key]] : [obj1[key], obj2[key]];
    }
   })
}


function generateNewData(data) {
    const newData = [];
    Object.keys(data).forEach((key) => {
        const { head, rows = [] } = data[key];
        rows.forEach((row) => {
            newData.push({
                '数据来源': head.packageNo,
                '采购包编号及名称': head.packageName,
                '课程方向名称': head.theme,
                '该课程方向推荐的课程名称': row['__EMPTY'],
                '该门课程推荐的讲师姓名': Array.isArray(row['__EMPTY_7']) ? row['__EMPTY_7'].join('、') : row['__EMPTY_7'],
            })
        })
    })
    newData.sort((a, b) => {
        const aMatch = a['采购包编号及名称'].match(/包(\d+)(?:-(\d+))?/);
        const bMatch = b['采购包编号及名称'].match(/包(\d+)(?:-(\d+))?/);
        const aMajor = parseInt(aMatch[1]);
        const bMajor = parseInt(bMatch[1]);
        if (aMajor !== bMajor) {
            return aMajor - bMajor;
        }
        const aMinor = parseInt(aMatch[2] || 0);
        const bMinor = parseInt(bMatch[2] || 0);
        return aMinor - bMinor;
    });

    // 写入JSON文件
    fs.writeFileSync(path.join(outputDir, '目标数据.json'), JSON.stringify(newData, null, 2), 'utf8');

    // 写入XLSX文件
    const worksheet = xlsx.utils.json_to_sheet(newData);
    const workbook = xlsx.utils.book_new();
    xlsx.utils.book_append_sheet(workbook, worksheet, 'Sheet1');
    xlsx.writeFile(workbook, path.join(outputDir, '目标数据.xlsx'));
}
console.log('All files processed successfully!');