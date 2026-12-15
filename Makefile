# Licensed under the MIT License
# https://github.com/craigahobbs/simple-esm-lint/blob/main/LICENSE


# Download javascript-build
JAVASCRIPT_BUILD_DIR ?= ../javascript-build
define WGET
ifeq '$$(wildcard $(notdir $(1)))' ''
$$(info Downloading $(notdir $(1)))
$$(shell [ -f $(JAVASCRIPT_BUILD_DIR)/$(notdir $(1)) ] && cp $(JAVASCRIPT_BUILD_DIR)/$(notdir $(1)) . || $(call WGET_CMD, $(1)))
endif
endef
WGET_CMD = if command -v wget >/dev/null 2>&1; then wget -q -c $(1); else curl -f -Os $(1); fi
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/Makefile.base))
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/jsdoc.json))


# Include javascript-build
include Makefile.base


clean:
	rm -rf Makefile.base jsdoc.json


# simple-esm-lint lints itself, so don't install it - link this package's bin for "npx simple-esm-lint"
SIMPLE_LINT_VERSION :=
SIMPLE_ESM_LINT_VERSION :=
LINT_ARGS := $(LINT_ARGS) bin/ tools/
_lint: node_modules/.bin/simple-esm-lint
node_modules/.bin/simple-esm-lint: build/npm.build
	mkdir -p $(dir $@)
	ln -sf ../../bin/simple-esm-lint.js $@


help:
	@echo "            [simple-esm-lint]"


# Copy the static documentation (rule pages)
doc:
	cp -R static/* build/doc/
