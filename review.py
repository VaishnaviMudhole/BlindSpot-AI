"""Load the public BlindSpot adapter and build proposal review prompts."""
def load():
    import torch
    from transformers import AutoProcessor, AutoModelForMultimodalLM
    from peft import PeftModel
    if not torch.cuda.is_available():
        raise RuntimeError("Select a CUDA GPU such as a T4 before loading.")
    name = 'Qwen/Qwen3.5-4B'
    processor = AutoProcessor.from_pretrained(name)
    base = AutoModelForMultimodalLM.from_pretrained(name, dtype=torch.float16, device_map={"":0})
    model = PeftModel.from_pretrained(base, "Vaishnavidm/BlindSpot-AI-4B", is_trainable=False, autocast_adapter_dtype=False).eval()
    return processor, model

def generate(processor,model,prompt,**options):
    inputs=processor.apply_chat_template([{"role":"user","content":prompt}], tokenize=True,
        return_dict=True,return_tensors="pt",add_generation_prompt=True,enable_thinking=False).to(model.device)
    import torch
    with torch.inference_mode(): output=model.generate(**inputs,max_new_tokens=1536,use_cache=True,do_sample=False,num_beams=1,**options)
    return processor.decode(output[0, inputs["input_ids"].shape[-1]:],skip_special_tokens=True).strip()

def review(checklist,proposal):
    return 'Review the proposal against the checklist. Report only material issues. Return just a JSON object with a findings array. Each finding must have category (missing_information, contradiction, hidden_assumption or unsupported_claim), evidence (exact quotes in an array), criterion_id (checklist identifier for missing information, otherwise null), explanation and question. For missing information use an empty evidence array. If no issues are found, leave the findings array empty.\n\n' + "Checklist:\n"+checklist+"\n\nProposal:\n"+proposal
